-- Base jetable uniquement : données et changement de rôle annulés.
begin;
do $$
declare u uuid:=gen_random_uuid(); outsider uuid:=gen_random_uuid(); o uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); j uuid:=gen_random_uuid(); e uuid:=gen_random_uuid(); d uuid:=gen_random_uuid();
begin
 insert into auth.users(id,email,email_confirmed_at) values(u,u::text||'@example.invalid',now()),(outsider,outsider::text||'@example.invalid',now());
 insert into public.fimaac_organizations(id,name,country_code) values(o,'Test','TG');
 insert into public.fimaac_memberships(organization_id,user_id,role) values(o,u,'accountant');
 insert into public.fimaac_companies(id,organization_id,name,country_code,currency_code) values(c,o,'Test','TG','XOF');
 insert into public.fimaac_company_access(organization_id,company_id,user_id) values(o,c,u);
 insert into public.fimaac_journals(id,organization_id,company_id,code,name) values(j,o,c,'AC','Test');
 insert into public.fimaac_entry_drafts(id,organization_id,company_id,journal_id,entry_date,label,created_by) values(e,o,c,j,current_date,'Test',u);
 insert into public.fimaac_entry_draft_lines(organization_id,company_id,entry_id,line_number,account_code,direction,amount_minor) values(o,c,e,1,'401','credit',1);
 insert into public.fimaac_documents(id,organization_id,company_id,original_name,storage_key,declared_content_type,size_bytes,uploaded_by) values(d,o,c,'Test.pdf',gen_random_uuid()::text,'application/pdf',1,u);
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform set_config('request.jwt.claims','{"aal":"aal1"}',true);
 execute 'set local role authenticated';
 if not exists(select 1 from public.fimaac_documents where id=d) then raise exception 'Compte sans facteur refusé'; end if;
 execute 'reset role';
 insert into auth.mfa_factors(id,user_id,factor_type,status,created_at,updated_at) values(gen_random_uuid(),u,'totp','verified',now(),now());
 execute 'set local role authenticated';
 if exists(select 1 from public.fimaac_organizations where id=o) or exists(select 1 from public.fimaac_memberships where organization_id=o) or exists(select 1 from public.fimaac_companies where id=c) or exists(select 1 from public.fimaac_company_access where company_id=c) or exists(select 1 from public.fimaac_journals where id=j) or exists(select 1 from public.fimaac_entry_drafts where id=e) or exists(select 1 from public.fimaac_entry_draft_lines where entry_id=e) or exists(select 1 from public.fimaac_documents where id=d) or exists(select 1 from public.fimaac_check_entry_draft(e)) then raise exception 'Données accessibles en AAL1 malgré un facteur'; end if;
 perform set_config('request.jwt.claims','{}',true);
 if exists(select 1 from public.fimaac_documents where id=d) then raise exception 'Jeton sans AAL accepté'; end if;
 perform set_config('request.jwt.claims','{"aal":"aal2"}',true);
 if not exists(select 1 from public.fimaac_documents where id=d) or not exists(select 1 from public.fimaac_entry_draft_lines where entry_id=e) or not exists(select 1 from public.fimaac_check_entry_draft(e)) then raise exception 'Compte AAL2 refusé'; end if;
 perform set_config('request.jwt.claim.sub',outsider::text,true);
 if exists(select 1 from public.fimaac_documents where id=d) or exists(select 1 from public.fimaac_organizations where id=o) then raise exception 'AAL2 contourne les droits dossier'; end if;
 if has_function_privilege('anon','public.fimaac_mfa_satisfied()','execute') then raise exception 'Fonction accessible anonymement'; end if;
 execute 'reset role';
end $$;
rollback;
