-- Test SQL uniquement : politique temporaire annulée, aucun transfert HTTP.
begin;
grant execute on function public.fimaac_reserve_original(uuid,uuid,text,text,bigint),public.fimaac_can_upload_original(text,text),public.fimaac_cancel_original_reservation(uuid) to authenticated;
create policy fimaac_test_upload on storage.objects for insert to authenticated with check (
 storage.allow_only_operation('object.upload') and public.fimaac_can_upload_original(bucket_id,name)
);
do $$
declare u uuid:=gen_random_uuid(); x uuid:=gen_random_uuid(); owner_id uuid:=gen_random_uuid(); o uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); c2 uuid:=gen_random_uuid(); r uuid:=gen_random_uuid(); r2 uuid; k text; k2 text; expiry timestamptz; failed boolean; i integer;
begin
 insert into auth.users(id,email,email_confirmed_at) values(u,u::text||'@example.invalid',now()),(x,x::text||'@example.invalid',now()),(owner_id,owner_id::text||'@example.invalid',now());
 insert into public.fimaac_organizations(id,name,country_code) values(o,'Test','TG');
 insert into public.fimaac_memberships(organization_id,user_id,role) values(o,u,'accountant'),(o,x,'viewer'),(o,owner_id,'owner');
 insert into public.fimaac_companies(id,organization_id,name,country_code,currency_code) values(c,o,'A','TG','XOF'),(c2,o,'B','TG','XOF');
 insert into public.fimaac_company_access(organization_id,company_id,user_id) values(o,c,u);
 perform set_config('request.jwt.claim.sub',u::text,true); execute 'set local role authenticated';
 select object_key,expires_at into k,expiry from public.fimaac_reserve_original(r,c,'Facture.pdf','application/pdf',123);
 select object_key into k2 from public.fimaac_reserve_original(r,c,'Facture.pdf','application/pdf',123);
 if k<>k2 or expiry<=now() or k not like o::text||'/'||c::text||'/%' then raise exception 'Réservation incorrecte'; end if;
 failed:=false; begin perform * from public.fimaac_reserve_original(r,c,'Autre.pdf','application/pdf',123); exception when invalid_parameter_value then failed:=true; end; if not failed then raise exception 'Clé réutilisée'; end if;
 failed:=false; begin perform * from public.fimaac_reserve_original(gen_random_uuid(),c2,'A','text/plain',1); exception when insufficient_privilege then failed:=true; end; if not failed then raise exception 'Autre dossier accepté'; end if;
 if not public.fimaac_can_upload_original('fimaac-originals',k) or public.fimaac_can_upload_original('autre',k) or public.fimaac_can_upload_original('fimaac-originals',k||'/x') then raise exception 'Contrôle de clé incorrect'; end if;
 perform set_config('request.jwt.claim.sub',x::text,true); if public.fimaac_can_upload_original('fimaac-originals',k) then raise exception 'Autre utilisateur accepté'; end if;
 perform set_config('request.jwt.claim.sub',u::text,true); perform set_config('storage.operation','storage.object.sign',true);
 failed:=false; begin insert into storage.objects(bucket_id,name) values('fimaac-originals',k); exception when insufficient_privilege then failed:=true; end; if not failed then raise exception 'Mauvaise opération acceptée'; end if;
 perform set_config('storage.operation','storage.object.upload',true); insert into storage.objects(bucket_id,name) values('fimaac-originals',k);
 if public.fimaac_can_upload_original('fimaac-originals',k) then raise exception 'Remplacement accepté'; end if;
 execute 'reset role'; delete from storage.objects where bucket_id='fimaac-originals' and name=k;
 delete from public.fimaac_company_access where organization_id=o and company_id=c and user_id=u; execute 'set local role authenticated';
 if public.fimaac_can_upload_original('fimaac-originals',k) then raise exception 'Attribution révoquée'; end if;
 execute 'reset role'; insert into public.fimaac_company_access(organization_id,company_id,user_id) values(o,c,u);
 insert into auth.mfa_factors(id,user_id,factor_type,status,created_at,updated_at) values(gen_random_uuid(),u,'totp','verified',now(),now());
 perform set_config('request.jwt.claims','{"aal":"aal1"}',true); execute 'set local role authenticated'; if public.fimaac_can_upload_original('fimaac-originals',k) then raise exception 'MFA absent'; end if;
 perform set_config('request.jwt.claims','{"aal":"aal2"}',true); if not public.fimaac_can_upload_original('fimaac-originals',k) then raise exception 'MFA valide refusé'; end if;
 if not public.fimaac_cancel_original_reservation(r) then raise exception 'Annulation refusée'; end if;
 if public.fimaac_cancel_original_reservation(r) then raise exception 'Annulation répétée incorrecte'; end if;
 if public.fimaac_can_upload_original('fimaac-originals',k) then raise exception 'Réservation annulée encore active'; end if;
 failed:=false; begin perform * from public.fimaac_reserve_original(r,c,'Facture.pdf','application/pdf',123); exception when invalid_parameter_value then failed:=true; end; if not failed then raise exception 'Réservation annulée réutilisée'; end if;
 -- Plafond de cinq réservations actives ; annuler ne supprime pas l'historique de quota.
 for i in 1..5 loop perform * from public.fimaac_reserve_original(gen_random_uuid(),c,'A','text/plain',1); end loop;
 failed:=false; begin perform * from public.fimaac_reserve_original(gen_random_uuid(),c,'B','text/plain',1); exception when raise_exception then failed:=true; end; if not failed then raise exception 'Quota actif non appliqué'; end if;
 execute 'reset role'; update public.fimaac_original_reservations set expires_at=clock_timestamp()-interval '1 hour',created_at=clock_timestamp()-interval '2 hours' where actor_id=u and state='pending';
 execute 'set local role authenticated'; perform * from public.fimaac_reserve_original(gen_random_uuid(),c,'C','text/plain',1);
 -- Les annulations libèrent les places actives mais ne contournent pas la limite horaire.
 for i in 1..18 loop r2:=gen_random_uuid(); perform * from public.fimaac_reserve_original(r2,c,'D','text/plain',1); perform public.fimaac_cancel_original_reservation(r2); end loop;
 failed:=false; begin perform * from public.fimaac_reserve_original(gen_random_uuid(),c,'E','text/plain',1); exception when raise_exception then failed:=true; end; if not failed then raise exception 'Quota horaire non appliqué'; end if;
 execute 'reset role'; update auth.users set banned_until=now()+interval '1 hour' where id=u; execute 'set local role authenticated';
 if public.fimaac_can_upload_original('fimaac-originals',k) then raise exception 'Compte banni accepté'; end if;
 execute 'reset role'; if has_function_privilege('anon','public.fimaac_reserve_original(uuid,uuid,text,text,bigint)','execute') then raise exception 'Fonction anonyme ouverte'; end if;
end $$;
rollback;
