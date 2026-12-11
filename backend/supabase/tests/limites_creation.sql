-- Projet d'essai uniquement, droits et données synthétiques annulés.
begin;
grant execute on function public.fimaac_create_organization(text,text) to authenticated;
grant execute on function public.fimaac_create_company(uuid,text,text,text) to authenticated;
do $$
declare u uuid:=gen_random_uuid(); v uuid:=gen_random_uuid(); o uuid:=gen_random_uuid(); new_id uuid; refus boolean;
begin
 insert into auth.users(id,email,email_confirmed_at) values(u,u::text||'@example.invalid',now()),(v,v::text||'@example.invalid',now());
 insert into public.fimaac_organizations(id,name,country_code) values(o,'Test','TG');
 insert into public.fimaac_memberships(organization_id,user_id,role) values(o,u,'owner'),(o,v,'admin');
 perform set_config('request.jwt.claim.sub',u::text,true); execute 'set local role authenticated';
 for i in 1..5 loop new_id := public.fimaac_create_organization('Synthétique','TG'); end loop;
 refus:=false; begin perform public.fimaac_create_organization('Trop','TG'); exception when raise_exception then refus:=true; end; if not refus then raise exception 'Quota organisation non appliqué'; end if;
 for i in 1..30 loop new_id := public.fimaac_create_company(o,'Synthétique','TG','XOF'); end loop;
 refus:=false; begin perform public.fimaac_create_company(o,'Trop','TG','XOF'); exception when raise_exception then refus:=true; end; if not refus then raise exception 'Quota entreprise non appliqué'; end if;
 if has_function_privilege('authenticated','public.fimaac_limit_creation(uuid,text)','execute') then raise exception 'Limiteur directement accessible'; end if;
 perform set_config('request.jwt.claim.sub',v::text,true);
 new_id:=public.fimaac_create_organization('Autre utilisateur','TG');
 new_id:=public.fimaac_create_company(o,'Autre utilisateur','TG','XOF');
 execute 'reset role';
 if (select count(*) from public.fimaac_security_events where actor_id=u and event_type='organization_created')<>5 or (select count(*) from public.fimaac_security_events where actor_id=u and event_type='company_created')<>30 then raise exception 'Journal des quotas incohérent'; end if;
 update public.fimaac_security_events set created_at=clock_timestamp()-interval '2 hours' where actor_id=u and event_type in ('organization_created','company_created');
 perform set_config('request.jwt.claim.sub',u::text,true); execute 'set local role authenticated';
 new_id:=public.fimaac_create_organization('Après expiration','TG');
 new_id:=public.fimaac_create_company(o,'Après expiration','TG','XOF');
 execute 'reset role';
end $$;
rollback;
