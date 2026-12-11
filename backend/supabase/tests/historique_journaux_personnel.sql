-- Données synthétiques et droits annulés à la fin de la transaction.
begin;
grant execute on function public.fimaac_recent_journal_requests() to authenticated;
do $$
declare u uuid:=gen_random_uuid(); x uuid:=gen_random_uuid(); o uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); j uuid:=gen_random_uuid(); r uuid:=gen_random_uuid(); i integer;
begin
 insert into auth.users(id,email,email_confirmed_at) values(u,u::text||'@example.invalid',now()),(x,x::text||'@example.invalid',now());
 insert into public.fimaac_organizations(id,name,country_code) values(o,'Organisation','TG');
 insert into public.fimaac_memberships(organization_id,user_id,role) values(o,u,'owner'),(o,x,'owner');
 insert into public.fimaac_companies(id,organization_id,name,country_code,currency_code) values(c,o,'Entreprise','TG','XOF');
 insert into public.fimaac_journals(id,organization_id,company_id,code,name) values(j,o,c,'ACH','Achats');
 insert into public.fimaac_journal_requests(actor_id,request_id,payload_hash,journal_id) values(u,r,sha256('test'::bytea),j);
 perform set_config('request.jwt.claim.sub',u::text,true); execute 'set local role authenticated';
 if not exists(select 1 from public.fimaac_recent_journal_requests() where request_id=r and journal_id=j and company_id=c and code='ACH') then raise exception 'Historique absent'; end if;
 perform set_config('request.jwt.claim.sub',x::text,true); if exists(select 1 from public.fimaac_recent_journal_requests()) then raise exception 'Historique étranger visible'; end if;
 execute 'reset role'; update public.fimaac_journal_requests set created_at=now()-interval '25 hours' where request_id=r and actor_id=u;
 perform set_config('request.jwt.claim.sub',u::text,true); execute 'set local role authenticated'; if exists(select 1 from public.fimaac_recent_journal_requests()) then raise exception 'Ancienne demande visible'; end if;
 execute 'reset role'; update public.fimaac_journal_requests set created_at=now() where request_id=r and actor_id=u;
 update public.fimaac_memberships set role='accountant' where organization_id=o and user_id=u; execute 'set local role authenticated'; if exists(select 1 from public.fimaac_recent_journal_requests()) then raise exception 'Rôle révoqué accepté'; end if;
 execute 'reset role'; update public.fimaac_memberships set role='admin' where organization_id=o and user_id=u;
 insert into auth.mfa_factors(id,user_id,factor_type,status,created_at,updated_at) values(gen_random_uuid(),u,'totp','verified',now(),now());
 perform set_config('request.jwt.claims','{"aal":"aal1"}',true); execute 'set local role authenticated'; if exists(select 1 from public.fimaac_recent_journal_requests()) then raise exception 'MFA requis'; end if;
 perform set_config('request.jwt.claims','{"aal":"aal2"}',true); if not exists(select 1 from public.fimaac_recent_journal_requests() where request_id=r) then raise exception 'MFA valide refusé'; end if;
 execute 'reset role'; update auth.users set banned_until=now()+interval '1 hour' where id=u; execute 'set local role authenticated'; if exists(select 1 from public.fimaac_recent_journal_requests()) then raise exception 'Compte banni accepté'; end if;
 execute 'reset role'; update auth.users set banned_until=null where id=u;
 for i in 1..30 loop insert into public.fimaac_journal_requests(actor_id,request_id,payload_hash,journal_id,created_at) values(u,gen_random_uuid(),sha256('test'::bytea),j,now()+i*interval '1 second'); end loop;
 execute 'set local role authenticated'; if (select count(*) from public.fimaac_recent_journal_requests())<>25 then raise exception 'Limite incorrecte'; end if;
 execute 'reset role'; if has_function_privilege('anon','public.fimaac_recent_journal_requests()','execute') then raise exception 'Historique public'; end if;
end $$;
rollback;
