-- Contrôles applicables uniquement à l'exercice CI synthétique.
do $$
declare n integer;
begin
 if current_database() not in ('fimaac_test','fimaac_restore') then raise exception 'Base de test attendue'; end if;
 if (select count(*) from auth.users)<>2 or (select count(*) from public.fimaac_organizations)<>2 or (select count(*) from public.fimaac_companies)<>2 or (select count(*) from public.fimaac_posted_entries where sealed)<>2 then raise exception 'Données synthétiques absentes'; end if;
 if (select count(*) from public.fimaac_posted_lines where amount_minor=9007199254740993)<>4 or (select sum(amount_minor) filter(where direction='debit') from public.fimaac_posted_lines)<>(select sum(amount_minor) filter(where direction='credit') from public.fimaac_posted_lines) then raise exception 'Montants altérés'; end if;
 if has_table_privilege('anon','public.fimaac_posted_entries','select') or has_table_privilege('authenticated','public.fimaac_posted_entries','select') or has_function_privilege('authenticated','public.fimaac_post_draft(uuid,uuid,uuid,text,boolean)','execute') then raise exception 'Droits involontaires après restauration'; end if;
 if not (select relrowsecurity from pg_class where oid='public.fimaac_posted_entries'::regclass) then raise exception 'RLS inactive'; end if;
 select count(*) into n from pg_trigger where tgrelid='public.fimaac_posted_entries'::regclass and not tgisinternal and tgenabled <> 'D';
 if n<2 then raise exception 'Triggers de protection absents'; end if;
end $$;
-- Démontrer que le scellement restauré refuse la modification.
do $$
declare refuse boolean:=false;
begin
 begin update public.fimaac_posted_entries set label='Altération'; exception when insufficient_privilege then refuse:=true; end;
 if not refuse then raise exception 'Écriture restaurée modifiable'; end if;
end $$;

-- Les politiques restaurées sont exercées, pas seulement inspectées.
begin;
set local role authenticated;
do $$
begin
 perform set_config('request.jwt.claim.sub','c1000000-0000-4000-8000-000000000001',true);
 perform set_config('request.jwt.claims','{"aal":"aal1"}',true);
 if (select count(*) from public.fimaac_companies)<>0 then raise exception 'MFA requis mais non appliqué'; end if;
 perform set_config('request.jwt.claims','{"aal":"aal2"}',true);
 if (select count(*) from public.fimaac_companies)<>1 or not exists(select 1 from public.fimaac_companies where name='Entreprise synthétique') then raise exception 'Accès du propriétaire incorrect'; end if;
 perform set_config('request.jwt.claim.sub','c2000000-0000-4000-8000-000000000002',true);
 perform set_config('request.jwt.claims','{"aal":"aal1"}',true);
 if (select count(*) from public.fimaac_companies)<>1 or not exists(select 1 from public.fimaac_companies where name='Autre entreprise synthétique') then raise exception 'Isolation des entreprises incorrecte'; end if;
end $$;
rollback;
