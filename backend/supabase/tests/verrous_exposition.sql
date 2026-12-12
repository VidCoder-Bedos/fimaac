-- Garde-fou de la phase expérimentale fermée, pas audit complet de sécurité.
-- Une ouverture future doit être explicitement revue et remplacer ce contrat.
begin;
do $$
declare t record; f record; role_name text; privilege_name text;
  allowed_functions text[] := array[
    'fimaac_active_account()', 'fimaac_mfa_satisfied()',
    'fimaac_can_access_company(uuid,uuid)', 'fimaac_check_entry_draft(uuid)'
  ];
begin
  for t in select c.oid, c.relname, c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relname like 'fimaac\_%' escape '\' and c.relkind in ('r','p') loop
    if not t.relrowsecurity then raise exception 'RLS absente sur %', t.relname; end if;
    foreach role_name in array array['anon','authenticated'] loop
      foreach privilege_name in array array['INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER'] loop
        if has_table_privilege(role_name,t.oid,privilege_name) then raise exception 'Droit % de % sur %',privilege_name,role_name,t.relname; end if;
      end loop;
    end loop;
    if has_table_privilege('anon',t.oid,'SELECT') then raise exception 'Lecture anonyme sur %',t.relname; end if;
  end loop;
  for f in select p.oid, p.proname, oidvectortypes(p.proargtypes) args from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname like 'fimaac\_%' escape '\' loop
    if has_function_privilege('anon',f.oid,'EXECUTE') then raise exception 'Fonction anonyme : %',f.proname; end if;
    if has_function_privilege('authenticated',f.oid,'EXECUTE') and not (f.proname || '(' || replace(f.args, ', ', ',') || ')' = any(allowed_functions)) then
      raise exception 'Fonction client inattendue : %(%)',f.proname,f.args;
    end if;
  end loop;
  -- Les résultats privilégiés et les traces de vérification ne doivent jamais
  -- devenir consultables par un rôle client à cause d'un futur GRANT implicite.
  foreach role_name in array array['anon','authenticated'] loop
    if has_table_privilege(role_name,'public.fimaac_original_verifications','SELECT')
      or has_table_privilege(role_name,'public.fimaac_original_reservations','SELECT')
      or has_table_privilege(role_name,'public.fimaac_chart_accounts','SELECT')
      or has_table_privilege(role_name,'public.fimaac_chart_account_requests','SELECT')
      or has_table_privilege(role_name,'public.fimaac_period_requests','SELECT') then
      raise exception 'Lecture privée inattendue pour %',role_name;
    end if;
    if has_function_privilege(role_name,'public.fimaac_finish_verified_original(uuid,uuid,text,uuid,text,bigint,bytea)','EXECUTE')
      or has_function_privilege(role_name,'public.fimaac_inventory_originals(text,integer)','EXECUTE')
      or has_function_privilege(role_name,'public.fimaac_prepare_original_verification(uuid,uuid,text)','EXECUTE') then
      raise exception 'Fonction serveur privilégiée exposée pour %',role_name;
    end if;
  end loop;
  if not has_function_privilege('service_role','public.fimaac_finish_verified_original(uuid,uuid,text,uuid,text,bigint,bytea)','EXECUTE')
    or not has_function_privilege('service_role','public.fimaac_inventory_originals(text,integer)','EXECUTE')
    or not has_function_privilege('service_role','public.fimaac_prepare_original_verification(uuid,uuid,text)','EXECUTE') then
    raise exception 'Droits serveur attendus absents';
  end if;
  if not exists(select 1 from storage.buckets where id='fimaac-originals' and not public and file_size_limit=52428800) then raise exception 'Bucket absent, public ou limite modifiée'; end if;
  if not exists(select 1 from pg_class where oid='storage.objects'::regclass and relrowsecurity) then raise exception 'RLS Storage absente'; end if;
  if exists(select 1 from pg_policies where schemaname='storage' and tablename='objects') then raise exception 'Politique Storage à examiner avant ouverture'; end if;
end $$;
rollback;
