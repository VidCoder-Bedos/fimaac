-- Jeu synthétique et droit temporaire annulés après le test.
begin;
grant execute on function public.fimaac_recent_original_requests(uuid) to authenticated;
do $$
declare u uuid:=gen_random_uuid(); x uuid:=gen_random_uuid(); o uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); c2 uuid:=gen_random_uuid(); req uuid:=gen_random_uuid(); i integer;
begin
 insert into auth.users(id,email,email_confirmed_at) values(u,u::text||'@example.invalid',now()),(x,x::text||'@example.invalid',now());
 insert into public.fimaac_organizations(id,name,country_code) values(o,'Test','TG');
 insert into public.fimaac_memberships(organization_id,user_id,role) values(o,u,'owner'),(o,x,'owner');
 insert into public.fimaac_companies(id,organization_id,name,country_code,currency_code) values(c,o,'Test','TG','XOF'),(c2,o,'Autre','TG','XOF');
 insert into public.fimaac_original_reservations(actor_id,request_id,organization_id,company_id,object_key,original_name,declared_content_type,size_bytes,payload_hash,created_at,expires_at)
 values(u,req,o,c,o::text||'/'||c::text||'/'||gen_random_uuid()::text,'test.pdf','application/pdf',3,sha256('test'::bytea),now()-interval '2 minutes',now()-interval '1 minute'),
 (u,gen_random_uuid(),o,c2,o::text||'/'||c2::text||'/'||gen_random_uuid()::text,'autre.pdf','application/pdf',3,sha256('test'::bytea),now(),now()+interval '30 minutes'),
 (x,gen_random_uuid(),o,c,o::text||'/'||c::text||'/'||gen_random_uuid()::text,'tiers.pdf','application/pdf',3,sha256('test'::bytea),now(),now()+interval '30 minutes'),
 (u,gen_random_uuid(),o,c,o::text||'/'||c::text||'/'||gen_random_uuid()::text,'ancien.pdf','application/pdf',3,sha256('test'::bytea),now()-interval '25 hours',now()-interval '24 hours');
 perform set_config('request.jwt.claim.sub',u::text,true); execute 'set local role authenticated';
 if (select count(*) from public.fimaac_recent_original_requests(c))<>1 or not exists(select 1 from public.fimaac_recent_original_requests(c) where request_id=req and state='expired') then raise exception 'Historique ou filtre incorrect'; end if;
 if (select count(*) from public.fimaac_recent_original_requests(c2))<>1 or exists(select 1 from public.fimaac_recent_original_requests(null)) then raise exception 'Dossier incorrect'; end if;
 perform set_config('request.jwt.claim.sub',x::text,true); if exists(select 1 from public.fimaac_recent_original_requests(c) where request_id=req) then raise exception 'Demande étrangère exposée'; end if;
 execute 'reset role'; update public.fimaac_memberships set role='accountant' where organization_id=o and user_id=u;
 perform set_config('request.jwt.claim.sub',u::text,true);execute 'set local role authenticated';if exists(select 1 from public.fimaac_recent_original_requests(c)) then raise exception 'Attribution manquante ignorée';end if;
 execute 'reset role';insert into public.fimaac_company_access(organization_id,company_id,user_id) values(o,c,u);execute 'set local role authenticated';if not exists(select 1 from public.fimaac_recent_original_requests(c) where request_id=req) then raise exception 'Attribution refusée';end if;
 execute 'reset role';insert into auth.mfa_factors(id,user_id,factor_type,status,created_at,updated_at) values(gen_random_uuid(),u,'totp','verified',now(),now());
 perform set_config('request.jwt.claims','{"aal":"aal1"}',true);execute 'set local role authenticated';if exists(select 1 from public.fimaac_recent_original_requests(c)) then raise exception 'MFA ignoré';end if;
 perform set_config('request.jwt.claims','{"aal":"aal2"}',true);if not exists(select 1 from public.fimaac_recent_original_requests(c)) then raise exception 'MFA refusé';end if;
 execute 'reset role';update auth.users set banned_until=now()+interval '1 hour' where id=u;execute 'set local role authenticated';if exists(select 1 from public.fimaac_recent_original_requests(c)) then raise exception 'Compte banni accepté';end if;
 execute 'reset role';update auth.users set banned_until=null where id=u;
 for i in 1..30 loop insert into public.fimaac_original_reservations(actor_id,request_id,organization_id,company_id,object_key,original_name,declared_content_type,size_bytes,payload_hash,created_at,expires_at) values(u,gen_random_uuid(),o,c,o::text||'/'||c::text||'/'||gen_random_uuid()::text,'test.pdf','application/pdf',3,sha256('test'::bytea),now()+i*interval '1 second',now()+interval '30 minutes'); end loop;
 execute 'set local role authenticated';if (select count(*) from public.fimaac_recent_original_requests(c))<>25 then raise exception 'Limite incorrecte';end if;
 execute 'reset role';if has_function_privilege('anon','public.fimaac_recent_original_requests(uuid)','execute') then raise exception 'Accès anonyme';end if;
end $$;
rollback;
