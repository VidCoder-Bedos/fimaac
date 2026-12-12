-- Données et droits de test annulés.
begin;
grant execute on function public.fimaac_create_journal_once(uuid,uuid,text,text) to authenticated;
do $$
declare u uuid:=gen_random_uuid(); x uuid:=gen_random_uuid(); o uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); r uuid:=gen_random_uuid(); j uuid; failed boolean;
begin
 insert into auth.users(id,email,email_confirmed_at) values(u,u::text||'@example.invalid',now()),(x,x::text||'@example.invalid',now());
 insert into public.fimaac_organizations(id,name,country_code) values(o,'Organisation','TG');
 insert into public.fimaac_memberships(organization_id,user_id,role) values(o,u,'owner'),(o,x,'accountant');
 insert into public.fimaac_companies(id,organization_id,name,country_code,currency_code) values(c,o,'Entreprise','TG','XOF');
 perform set_config('request.jwt.claim.sub',u::text,true); execute 'set local role authenticated';
 j:=public.fimaac_create_journal_once(r,c,'ach','Achats');
 if j <> public.fimaac_create_journal_once(r,c,'ach','Achats') then raise exception 'Rejeu non idempotent'; end if;
 failed:=false; begin perform public.fimaac_create_journal_once(r,c,'VT','Ventes'); exception when invalid_parameter_value then failed:=true; end; if not failed then raise exception 'Clé réutilisée acceptée'; end if;
 failed:=false; begin perform public.fimaac_create_journal_once(gen_random_uuid(),c,'ach','Autre'); exception when unique_violation then failed:=true; end; if not failed then raise exception 'Code dupliqué accepté'; end if;
 perform set_config('request.jwt.claim.sub',x::text,true); failed:=false; begin perform public.fimaac_create_journal_once(r,c,'ach','Achats'); exception when insufficient_privilege then failed:=true; end; if not failed then raise exception 'Comptable autorisé'; end if;
 execute 'reset role'; update public.fimaac_memberships set role='viewer' where organization_id=o and user_id=u;
 perform set_config('request.jwt.claim.sub',u::text,true); execute 'set local role authenticated'; failed:=false; begin perform public.fimaac_create_journal_once(r,c,'ach','Achats'); exception when insufficient_privilege then failed:=true; end; if not failed then raise exception 'Rejeu après révocation accepté'; end if;
 execute 'reset role'; update public.fimaac_memberships set role='owner' where organization_id=o and user_id=u;
 insert into auth.mfa_factors(id,user_id,factor_type,status,created_at,updated_at) values(gen_random_uuid(),u,'totp','verified',now(),now());
 perform set_config('request.jwt.claims','{"aal":"aal1"}',true); execute 'set local role authenticated'; failed:=false; begin perform public.fimaac_create_journal_once(r,c,'ach','Achats'); exception when insufficient_privilege then failed:=true; end; if not failed then raise exception 'Rejeu sans MFA accepté'; end if;
 perform set_config('request.jwt.claims','{"aal":"aal2"}',true); if public.fimaac_create_journal_once(r,c,'ach','Achats') <> j then raise exception 'Rejeu MFA refusé'; end if;
 execute 'reset role'; update auth.users set banned_until=now()+interval '1 hour' where id=u; execute 'set local role authenticated'; failed:=false; begin perform public.fimaac_create_journal_once(r,c,'ach','Achats'); exception when insufficient_privilege then failed:=true; end; if not failed then raise exception 'Compte banni accepté'; end if;
 execute 'reset role'; if (select count(*) from public.fimaac_journal_requests where actor_id=u)<>1 or (select count(*) from public.fimaac_journals where company_id=c)<>1 then raise exception 'Nombre incorrect'; end if;
 if has_function_privilege('anon','public.fimaac_create_journal_once(uuid,uuid,text,text)','execute') then raise exception 'Fonction ouverte anonymement'; end if;
end $$;
rollback;
