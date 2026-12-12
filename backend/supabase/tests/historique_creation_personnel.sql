-- Exécuter sur base jetable ou projet vide ; autorisations et données annulées.
begin;
grant execute on function public.fimaac_recent_creation_requests(),public.fimaac_create_organization_once(uuid,text,text),public.fimaac_create_company_once(uuid,uuid,text,text,text) to authenticated;
do $$
declare u uuid:=gen_random_uuid(); x uuid:=gen_random_uuid(); a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); o uuid; c uuid;
begin
 insert into auth.users(id,email,email_confirmed_at) values(u,u::text||'@example.invalid',now()),(x,x::text||'@example.invalid',now());
 perform set_config('request.jwt.claim.sub',u::text,true); execute 'set local role authenticated';
 o:=public.fimaac_create_organization_once(a,'Organisation','TG'); c:=public.fimaac_create_company_once(b,o,'Entreprise','TG','XOF');
 if (select count(*) from public.fimaac_recent_creation_requests())<>2 or not exists(select 1 from public.fimaac_recent_creation_requests() where request_id=b and organization_id=o and company_id=c and company_name='Entreprise') then raise exception 'Historique personnel absent'; end if;
 perform set_config('request.jwt.claim.sub',x::text,true);
 if exists(select 1 from public.fimaac_recent_creation_requests()) then raise exception 'Historique étranger visible'; end if;
 execute 'reset role'; update public.fimaac_creation_requests set created_at=now()-interval '25 hours' where request_id=a and actor_id=u;
 perform set_config('request.jwt.claim.sub',u::text,true); execute 'set local role authenticated';
 if (select count(*) from public.fimaac_recent_creation_requests())<>1 then raise exception 'Fenêtre incorrecte'; end if;
 execute 'reset role'; update public.fimaac_memberships set role='viewer' where organization_id=o and user_id=u; execute 'set local role authenticated';
 if exists(select 1 from public.fimaac_recent_creation_requests()) then raise exception 'Historique de dossier non attribué visible'; end if;
 execute 'reset role'; insert into public.fimaac_company_access(organization_id,company_id,user_id) values(o,c,u); execute 'set local role authenticated';
 if (select count(*) from public.fimaac_recent_creation_requests())<>1 then raise exception 'Dossier attribué masqué'; end if;
 execute 'reset role'; insert into auth.mfa_factors(id,user_id,factor_type,status,created_at,updated_at) values(gen_random_uuid(),u,'totp','verified',now(),now());
 perform set_config('request.jwt.claims','{"aal":"aal1"}',true); execute 'set local role authenticated';
 if exists(select 1 from public.fimaac_recent_creation_requests()) then raise exception 'Historique accessible sans MFA'; end if;
 perform set_config('request.jwt.claims','{"aal":"aal2"}',true);
 if (select count(*) from public.fimaac_recent_creation_requests())<>1 then raise exception 'Historique AAL2 masqué'; end if;
 execute 'reset role'; update auth.users set banned_until=now()+interval '1 hour' where id=u; execute 'set local role authenticated';
 if exists(select 1 from public.fimaac_recent_creation_requests()) then raise exception 'Historique accessible après bannissement'; end if;
 execute 'reset role';
 if has_function_privilege('anon','public.fimaac_recent_creation_requests()','execute') then raise exception 'Historique public'; end if;
end $$;
rollback;
