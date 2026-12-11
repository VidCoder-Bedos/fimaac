-- Données et droits synthétiques annulés en fin de transaction.
begin;
grant execute on function public.fimaac_original_request_status(uuid) to authenticated;
do $$
declare u uuid:=gen_random_uuid(); x uuid:=gen_random_uuid(); o uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); req uuid:=gen_random_uuid(); doc uuid:=gen_random_uuid();
begin
 insert into auth.users(id,email,email_confirmed_at) values(u,u::text||'@example.invalid',now()),(x,x::text||'@example.invalid',now());
 insert into public.fimaac_organizations(id,name,country_code) values(o,'Test','TG');
 insert into public.fimaac_memberships(organization_id,user_id,role) values(o,u,'owner'),(o,x,'owner');
 insert into public.fimaac_companies(id,organization_id,name,country_code,currency_code) values(c,o,'Test','TG','XOF');
 insert into public.fimaac_original_reservations(actor_id,request_id,organization_id,company_id,object_key,original_name,declared_content_type,size_bytes,payload_hash,expires_at)
 values(u,req,o,c,o::text||'/'||c::text||'/'||gen_random_uuid()::text,'test.pdf','application/pdf',3,sha256('test'::bytea),now()+interval '10 minutes');
 perform set_config('request.jwt.claim.sub',u::text,true); execute 'set local role authenticated';
 if not exists(select 1 from public.fimaac_original_request_status(req) where state='pending' and document_id is null and company_id=c) then raise exception 'Réservation absente'; end if;
 if exists(select 1 from public.fimaac_original_request_status(gen_random_uuid())) then raise exception 'Demande inexistante exposée'; end if;
 perform set_config('request.jwt.claim.sub',x::text,true);
 if exists(select 1 from public.fimaac_original_request_status(req)) then raise exception 'Demande étrangère exposée'; end if;
 execute 'reset role'; update public.fimaac_original_reservations set state='cancelled' where actor_id=u and request_id=req;
 perform set_config('request.jwt.claim.sub',u::text,true); execute 'set local role authenticated';
 if not exists(select 1 from public.fimaac_original_request_status(req) where state='cancelled') then raise exception 'Annulation absente'; end if;
 execute 'reset role'; update public.fimaac_original_reservations set state='pending',expires_at=created_at+interval '1 second',created_at=now()-interval '1 hour' where actor_id=u and request_id=req;
 execute 'set local role authenticated'; if not exists(select 1 from public.fimaac_original_request_status(req) where state='expired') then raise exception 'Expiration absente'; end if;
 execute 'reset role'; update public.fimaac_original_reservations set state='completed' where actor_id=u and request_id=req;
 execute 'set local role authenticated'; if not exists(select 1 from public.fimaac_original_request_status(req) where state='incoherent' and document_id is null) then raise exception 'Finalisation incohérente masquée'; end if;
 execute 'reset role';
 insert into public.fimaac_documents(id,organization_id,company_id,original_name,storage_key,declared_content_type,size_bytes,uploaded_by)
 select doc,o,c,original_name,object_key,declared_content_type,size_bytes,u from public.fimaac_original_reservations where actor_id=u and request_id=req;
 insert into public.fimaac_original_verifications(actor_id,request_id,document_id,storage_object_id,storage_version,observed_size,sha256) values(u,req,doc,gen_random_uuid(),'v1',3,sha256('abc'::bytea));
 execute 'set local role authenticated'; if not exists(select 1 from public.fimaac_original_request_status(req) where state='completed' and document_id=doc) then raise exception 'Finalisation absente'; end if;
 execute 'reset role'; update public.fimaac_memberships set role='accountant' where organization_id=o and user_id=u;
 execute 'set local role authenticated'; if exists(select 1 from public.fimaac_original_request_status(req)) then raise exception 'Attribution manquante ignorée'; end if;
 execute 'reset role'; insert into public.fimaac_company_access(organization_id,company_id,user_id) values(o,c,u); execute 'set local role authenticated';
 if not exists(select 1 from public.fimaac_original_request_status(req)) then raise exception 'Comptable attribué refusé'; end if;
 execute 'reset role'; insert into auth.mfa_factors(id,user_id,factor_type,status,created_at,updated_at) values(gen_random_uuid(),u,'totp','verified',now(),now());
 perform set_config('request.jwt.claims','{"aal":"aal1"}',true); execute 'set local role authenticated';
 if exists(select 1 from public.fimaac_original_request_status(req)) then raise exception 'MFA ignoré'; end if;
 perform set_config('request.jwt.claims','{"aal":"aal2"}',true); if not exists(select 1 from public.fimaac_original_request_status(req)) then raise exception 'MFA refusé'; end if;
 execute 'reset role'; update auth.users set banned_until=now()+interval '1 hour' where id=u; execute 'set local role authenticated';
 if exists(select 1 from public.fimaac_original_request_status(req)) then raise exception 'Compte banni accepté'; end if;
 execute 'reset role'; if has_function_privilege('anon','public.fimaac_original_request_status(uuid)','execute') then raise exception 'Accès anonyme'; end if;
end $$;
rollback;
