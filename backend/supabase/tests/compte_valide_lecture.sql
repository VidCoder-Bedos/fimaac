-- Règles restrictives avec jeton inchangé ; transaction annulée.
begin;
do $$
declare u uuid:=gen_random_uuid(); o uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); j uuid:=gen_random_uuid(); e uuid:=gen_random_uuid(); d uuid:=gen_random_uuid();
begin
 insert into auth.users(id,email,email_confirmed_at) values(u,u::text||'@example.invalid',now());
 insert into public.fimaac_organizations(id,name,country_code) values(o,'Test','TG');
 insert into public.fimaac_memberships(organization_id,user_id,role) values(o,u,'accountant');
 insert into public.fimaac_companies(id,organization_id,name,country_code,currency_code) values(c,o,'Test','TG','XOF');
 insert into public.fimaac_company_access(organization_id,company_id,user_id) values(o,c,u);
 insert into public.fimaac_journals(id,organization_id,company_id,code,name) values(j,o,c,'AC','Test');
 insert into public.fimaac_entry_drafts(id,organization_id,company_id,journal_id,entry_date,label,created_by) values(e,o,c,j,current_date,'Test',u);
 insert into public.fimaac_entry_draft_lines(organization_id,company_id,entry_id,line_number,account_code,direction,amount_minor) values(o,c,e,1,'401','credit',1);
 insert into public.fimaac_documents(id,organization_id,company_id,original_name,storage_key,declared_content_type,size_bytes,uploaded_by) values(d,o,c,'Test.pdf',gen_random_uuid()::text,'application/pdf',1,u);
 perform set_config('request.jwt.claim.sub',u::text,true); perform set_config('request.jwt.claims','{"aal":"aal2"}',true);
 execute 'set local role authenticated';
 if not public.fimaac_active_account() or not exists(select 1 from public.fimaac_organizations where id=o) or not exists(select 1 from public.fimaac_documents where id=d) or not exists(select 1 from public.fimaac_check_entry_draft(e)) then raise exception 'Compte actif refusé'; end if;
 execute 'reset role'; update auth.users set banned_until=now()+interval '1 hour' where id=u; execute 'set local role authenticated';
 if public.fimaac_active_account() or exists(select 1 from public.fimaac_organizations where id=o) or exists(select 1 from public.fimaac_memberships where organization_id=o) or exists(select 1 from public.fimaac_companies where id=c) or exists(select 1 from public.fimaac_company_access where company_id=c) or exists(select 1 from public.fimaac_journals where id=j) or exists(select 1 from public.fimaac_entry_drafts where id=e) or exists(select 1 from public.fimaac_entry_draft_lines where entry_id=e) or exists(select 1 from public.fimaac_documents where id=d) or exists(select 1 from public.fimaac_check_entry_draft(e)) then raise exception 'Compte banni peut lire'; end if;
 execute 'reset role'; update auth.users set banned_until=null, email_confirmed_at=null where id=u; execute 'set local role authenticated';
 if public.fimaac_active_account() or exists(select 1 from public.fimaac_documents where id=d) then raise exception 'Compte non confirmé peut lire'; end if;
 execute 'reset role'; update auth.users set email_confirmed_at=now(), is_anonymous=true where id=u; execute 'set local role authenticated';
 if public.fimaac_active_account() or exists(select 1 from public.fimaac_documents where id=d) then raise exception 'Compte anonyme peut lire'; end if;
 execute 'reset role'; update auth.users set is_anonymous=false,banned_until=now()-interval '1 hour' where id=u; execute 'set local role authenticated';
 if not public.fimaac_active_account() or not exists(select 1 from public.fimaac_documents where id=d) then raise exception 'Compte à bannissement expiré refusé'; end if;
 if has_function_privilege('anon','public.fimaac_active_account()','execute') then raise exception 'Contrôle accessible anonymement'; end if;
 execute 'reset role';
end $$;
rollback;
