-- Base jetable uniquement : droits et données synthétiques annulés.
begin;
grant execute on function public.fimaac_create_organization(text,text) to authenticated;
grant execute on function public.fimaac_create_company(uuid,text,text,text) to authenticated;
grant execute on function public.fimaac_create_journal(uuid,text,text) to authenticated;
grant execute on function public.fimaac_create_entry_draft(uuid,date,text,jsonb) to authenticated;
grant execute on function public.fimaac_set_company_access(uuid,uuid,boolean) to authenticated;
do $$
declare u uuid:=gen_random_uuid(); v uuid:=gen_random_uuid(); o uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); j uuid:=gen_random_uuid(); result_id uuid; blocked boolean;
begin
 insert into auth.users(id,email,email_confirmed_at) values(u,u::text||'@example.invalid',now()),(v,v::text||'@example.invalid',now());
 insert into public.fimaac_organizations(id,name,country_code) values(o,'Test','TG');
 insert into public.fimaac_memberships(organization_id,user_id,role) values(o,u,'admin'),(o,v,'viewer');
 insert into public.fimaac_companies(id,organization_id,name,country_code,currency_code) values(c,o,'Test','TG','XOF');
 insert into public.fimaac_journals(id,organization_id,company_id,code,name) values(j,o,c,'AC','Achats');
 insert into auth.mfa_factors(id,user_id,factor_type,status,created_at,updated_at) values(gen_random_uuid(),u,'totp','verified',now(),now());
 perform set_config('request.jwt.claim.sub',u::text,true); perform set_config('request.jwt.claims','{"aal":"aal1"}',true); execute 'set local role authenticated';
 blocked:=false; begin perform public.fimaac_create_organization('Test','TG'); exception when insufficient_privilege then blocked:=true; end; if not blocked then raise exception 'Organisation sans MFA'; end if;
 blocked:=false; begin perform public.fimaac_create_company(o,'Test','TG','XOF'); exception when insufficient_privilege then blocked:=true; end; if not blocked then raise exception 'Entreprise sans MFA'; end if;
 blocked:=false; begin perform public.fimaac_create_journal(c,'VE','Ventes'); exception when insufficient_privilege then blocked:=true; end; if not blocked then raise exception 'Journal sans MFA'; end if;
 blocked:=false; begin perform public.fimaac_create_entry_draft(j,current_date,'Test','[{"account_code":"601","direction":"debit","amount_minor":"1"}]'::jsonb); exception when insufficient_privilege then blocked:=true; end; if not blocked then raise exception 'Brouillon sans MFA'; end if;
 blocked:=false; begin perform public.fimaac_set_company_access(c,v,true); exception when insufficient_privilege then blocked:=true; end; if not blocked then raise exception 'Attribution sans MFA'; end if;
 perform set_config('request.jwt.claims','{"aal":"aal2"}',true);
 result_id:=public.fimaac_create_organization('Test','TG');
 result_id:=public.fimaac_create_company(o,'Test 2','TG','XOF');
 result_id:=public.fimaac_create_journal(c,'VE','Ventes');
 result_id:=public.fimaac_create_entry_draft(j,current_date,'Test','[{"account_code":"601","direction":"debit","amount_minor":"1"}]'::jsonb);
 if not public.fimaac_set_company_access(c,v,true) then raise exception 'Attribution AAL2 refusée'; end if;
 execute 'reset role';
end $$;
rollback;
