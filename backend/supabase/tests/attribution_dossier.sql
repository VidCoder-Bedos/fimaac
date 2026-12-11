-- Base de test ou vide seulement ; les droits et données sont annulés.
begin;
grant execute on function public.fimaac_set_company_access(uuid,uuid,boolean) to authenticated;
do $$
declare a uuid:=gen_random_uuid(); u uuid:=gen_random_uuid(); x uuid:=gen_random_uuid(); o uuid:=gen_random_uuid(); o2 uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); blocked boolean;
begin
 insert into auth.users(id,email,email_confirmed_at) values(a,a::text||'@example.invalid',now()),(u,u::text||'@example.invalid',now()),(x,x::text||'@example.invalid',now());
 insert into public.fimaac_organizations(id,name,country_code) values(o,'A','TG'),(o2,'B','TG');
 insert into public.fimaac_companies(id,organization_id,name,country_code,currency_code) values(c,o,'Test','TG','XOF');
 insert into public.fimaac_memberships(organization_id,user_id,role) values(o,a,'admin'),(o,u,'accountant'),(o2,x,'owner');
 perform set_config('request.jwt.claim.sub',a::text,true); execute 'set local role authenticated';
 if not public.fimaac_set_company_access(c,u,true) or public.fimaac_set_company_access(c,u,true) then raise exception 'Attribution non idempotente'; end if;
 perform set_config('request.jwt.claim.sub',u::text,true);
 if not exists(select 1 from public.fimaac_companies where id=c) then raise exception 'Attribution sans accès'; end if;
 blocked:=false; begin perform public.fimaac_set_company_access(c,u,true); exception when insufficient_privilege then blocked:=true; end; if not blocked then raise exception 'Comptable peut attribuer'; end if;
 perform set_config('request.jwt.claim.sub',x::text,true);
 blocked:=false; begin perform public.fimaac_set_company_access(c,u,false); exception when insufficient_privilege then blocked:=true; end; if not blocked then raise exception 'Externe peut retirer'; end if;
 perform set_config('request.jwt.claim.sub',a::text,true);
 blocked:=false; begin perform public.fimaac_set_company_access(c,a,false); exception when invalid_parameter_value then blocked:=true; end; if not blocked then raise exception 'Retrait fictif administrateur accepté'; end if;
 if not public.fimaac_set_company_access(c,u,false) or public.fimaac_set_company_access(c,u,false) then raise exception 'Retrait non idempotent'; end if;
 perform set_config('request.jwt.claim.sub',u::text,true);
 if exists(select 1 from public.fimaac_companies where id=c) then raise exception 'Retrait inefficace'; end if;
 execute 'reset role';
 if (select count(*) from public.fimaac_security_events where organization_id=o and actor_id=a and target_user_id=u and subject_id=c and event_type in('company_access_granted','company_access_revoked')) <> 2 then raise exception 'Traçabilité incorrecte'; end if;
end $$;
rollback;
