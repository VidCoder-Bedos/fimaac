-- Base jetable ou vide uniquement ; les droits et les données sont annulés.
begin;
grant execute on function public.fimaac_create_entry_draft(uuid,date,text,jsonb) to authenticated;
do $$
declare u uuid := gen_random_uuid(); x uuid := gen_random_uuid(); viewer uuid := gen_random_uuid(); o uuid := gen_random_uuid(); c uuid := gen_random_uuid(); j uuid := gen_random_uuid(); e uuid; n integer; denied boolean;
begin
 insert into auth.users(id,email,email_confirmed_at) values(u,u::text||'@example.invalid',now()),(x,x::text||'@example.invalid',now()),(viewer,viewer::text||'@example.invalid',now());
 insert into public.fimaac_organizations(id,name,country_code) values(o,'Test','TG');
 insert into public.fimaac_memberships(organization_id,user_id,role) values(o,u,'accountant'),(o,viewer,'viewer');
 insert into public.fimaac_companies(id,organization_id,name,country_code,currency_code) values(c,o,'Test','TG','XOF');
 insert into public.fimaac_company_access(organization_id,company_id,user_id) values(o,c,u);
 insert into public.fimaac_journals(id,organization_id,company_id,code,name) values(j,o,c,'AC','Test');
 perform set_config('request.jwt.claim.sub',u::text,true); execute 'set local role authenticated';
 e := public.fimaac_create_entry_draft(j,current_date,' Test ', '[{"account_code":" 401 ","direction":"credit","amount_minor":"9007199254740993"},{"account_code":"601","direction":"debit","amount_minor":"9007199254740993"}]'::jsonb);
 if not exists(select 1 from public.fimaac_check_entry_draft(e) where balanced and line_count=2 and credit_minor='9007199254740993') then raise exception 'Brouillon incorrect'; end if;
 denied := false; begin perform public.fimaac_create_entry_draft(j,current_date,'Test', '[{"account_code":"401","direction":"debit","amount_minor":"1"},{"account_code":"601","direction":"credit","amount_minor":"9223372036854775808"}]'::jsonb); exception when invalid_parameter_value then denied := true; end; if not denied then raise exception 'Dépassement accepté'; end if;
 denied := false; begin perform public.fimaac_create_entry_draft(j,current_date,'Test', '[{"account_code":"401","direction":"debit","amount_minor":1}]'::jsonb); exception when invalid_parameter_value then denied := true; end; if not denied then raise exception 'Montant numérique accepté'; end if;
 perform set_config('request.jwt.claim.sub',viewer::text,true); denied := false; begin perform public.fimaac_create_entry_draft(j,current_date,'Test','[]'::jsonb); exception when insufficient_privilege then denied := true; end; if not denied then raise exception 'Lecteur autorisé'; end if;
 perform set_config('request.jwt.claim.sub',x::text,true); denied := false; begin perform public.fimaac_create_entry_draft(j,current_date,'Test','[]'::jsonb); exception when insufficient_privilege then denied := true; end; if not denied then raise exception 'Utilisateur externe autorisé'; end if;
 execute 'reset role';
 select count(*) into n from public.fimaac_entry_drafts where organization_id=o; if n<>1 then raise exception 'Échec non atomique'; end if;
 if (select count(*) from public.fimaac_security_events where organization_id=o and actor_id=u and event_type='draft_created' and subject_id=e) <> 1 then raise exception 'Journal absent'; end if;
end $$;
rollback;
