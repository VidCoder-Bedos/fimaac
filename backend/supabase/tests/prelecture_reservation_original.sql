-- Test synthétique, transaction annulée ; aucun droit client accordé.
begin;
do $$
declare u uuid:=gen_random_uuid(); v uuid:=gen_random_uuid(); org uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); req uuid:=gen_random_uuid(); key text; n integer;
begin
 insert into auth.users(id,email,email_confirmed_at) values(u,u::text||'@example.invalid',now()),(v,v::text||'@example.invalid',now());
 insert into public.fimaac_organizations(id,name,country_code) values(org,'Test','TG');
 insert into public.fimaac_memberships(organization_id,user_id,role) values(org,u,'accountant'),(org,v,'owner');
 insert into public.fimaac_companies(id,organization_id,name,country_code,currency_code) values(c,org,'Test','TG','XOF');
 insert into public.fimaac_company_access(organization_id,company_id,user_id) values(org,c,u);
 key:=org::text||'/'||c::text||'/'||gen_random_uuid()::text;
 insert into public.fimaac_original_reservations(actor_id,request_id,organization_id,company_id,object_key,original_name,declared_content_type,size_bytes,payload_hash,expires_at)
 values(u,req,org,c,key,'test.txt','text/plain',42,sha256('fixture'::bytea),now()+interval '30 minutes');
 execute 'set local role service_role';
 select count(*) into n from public.fimaac_prepare_original_verification(u,req,'aal1') where actor_id=u and request_id=req and object_key=key and size_bytes=42 and state='pending';
 if n<>1 then raise exception 'Prélecture absente';end if;
 if exists(select 1 from public.fimaac_prepare_original_verification(v,req,'aal1')) or exists(select 1 from public.fimaac_prepare_original_verification(u,req,'invalide')) then raise exception 'Identité ou AAL incorrects';end if;
 execute 'reset role';insert into auth.mfa_factors(id,user_id,factor_type,status,created_at,updated_at) values(gen_random_uuid(),u,'totp','verified',now(),now());
 execute 'set local role service_role';
 if exists(select 1 from public.fimaac_prepare_original_verification(u,req,'aal1')) or not exists(select 1 from public.fimaac_prepare_original_verification(u,req,'aal2')) then raise exception 'MFA ignoré';end if;
 execute 'reset role';delete from public.fimaac_company_access where organization_id=org and company_id=c and user_id=u;execute 'set local role service_role';
 if exists(select 1 from public.fimaac_prepare_original_verification(u,req,'aal2')) then raise exception 'Attribution révoquée ignorée';end if;
 execute 'reset role';insert into public.fimaac_company_access(organization_id,company_id,user_id) values(org,c,u);
 update public.fimaac_original_reservations set state='cancelled' where actor_id=u and request_id=req;execute 'set local role service_role';
 if exists(select 1 from public.fimaac_prepare_original_verification(u,req,'aal2')) then raise exception 'Annulation ignorée';end if;
 execute 'reset role';
 if has_function_privilege('anon','public.fimaac_prepare_original_verification(uuid,uuid,text)','execute') or has_function_privilege('authenticated','public.fimaac_prepare_original_verification(uuid,uuid,text)','execute') or not has_function_privilege('service_role','public.fimaac_prepare_original_verification(uuid,uuid,text)','execute') then raise exception 'Droits incorrects';end if;
end $$;
rollback;
