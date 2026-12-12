-- Droits et données synthétiques annulés après test.
begin;
grant execute on function public.fimaac_create_organization_once(uuid,text,text),public.fimaac_create_company_once(uuid,uuid,text,text,text) to authenticated;
do $$
declare u uuid:=gen_random_uuid(); x uuid:=gen_random_uuid(); a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); o uuid; c uuid; denied boolean;
begin
 insert into auth.users(id,email,email_confirmed_at) values(u,u::text||'@example.invalid',now()),(x,x::text||'@example.invalid',now());
 perform set_config('request.jwt.claim.sub',u::text,true); execute 'set local role authenticated';
 o:=public.fimaac_create_organization_once(a,'Organisation','TG');
 if o<>public.fimaac_create_organization_once(a,'Organisation','TG') then raise exception 'Organisation dupliquée'; end if;
 c:=public.fimaac_create_company_once(b,o,'Entreprise','TG','XOF');
 if c<>public.fimaac_create_company_once(b,o,'Entreprise','TG','XOF') then raise exception 'Entreprise dupliquée'; end if;
 denied:=false; begin perform public.fimaac_create_organization_once(a,'Autre','TG'); exception when invalid_parameter_value then denied:=true; end; if not denied then raise exception 'Clé réutilisée'; end if;
 denied:=false; begin perform public.fimaac_create_company_once(a,o,'Entreprise','TG','XOF'); exception when invalid_parameter_value then denied:=true; end; if not denied then raise exception 'Clé inter-opérations acceptée'; end if;
 perform set_config('request.jwt.claim.sub',x::text,true); denied:=false; begin perform public.fimaac_create_company_once(b,o,'Entreprise','TG','XOF'); exception when insufficient_privilege then denied:=true; end; if not denied then raise exception 'Utilisateur extérieur accepté'; end if;
 execute 'reset role';
 if (select count(*) from public.fimaac_security_events where actor_id=u and event_type='organization_created')<>1 or (select count(*) from public.fimaac_security_events where actor_id=u and event_type='company_created')<>1 or (select count(*) from public.fimaac_creation_requests where actor_id=u)<>2 then raise exception 'Duplication ou absence de trace'; end if;
 insert into auth.mfa_factors(id,user_id,factor_type,status,created_at,updated_at) values(gen_random_uuid(),u,'totp','verified',now(),now());
 perform set_config('request.jwt.claim.sub',u::text,true); perform set_config('request.jwt.claims','{"aal":"aal1"}',true); execute 'set local role authenticated';
 denied:=false; begin perform public.fimaac_create_organization_once(a,'Organisation','TG'); exception when insufficient_privilege then denied:=true; end; if not denied then raise exception 'Rejeu sans MFA autorisé'; end if;
 perform set_config('request.jwt.claims','{"aal":"aal2"}',true); if public.fimaac_create_company_once(b,o,'Entreprise','TG','XOF')<>c then raise exception 'Rejeu MFA incorrect'; end if;
 execute 'reset role'; update public.fimaac_memberships set role='viewer' where organization_id=o and user_id=u; execute 'set local role authenticated';
 denied:=false; begin perform public.fimaac_create_company_once(b,o,'Entreprise','TG','XOF'); exception when insufficient_privilege then denied:=true; end; if not denied then raise exception 'Rejeu après retrait de rôle autorisé'; end if;
 execute 'reset role';
 if has_table_privilege('authenticated','public.fimaac_creation_requests','select') or has_function_privilege('anon','public.fimaac_create_organization_once(uuid,text,text)','execute') then raise exception 'Privilèges excessifs'; end if;
end $$;
rollback;
