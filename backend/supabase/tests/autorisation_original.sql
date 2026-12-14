-- Tests synthétiques sur base de test ou projet vide : aucun objet réel ; rollback.
begin;
grant execute on function public.fimaac_can_read_original(text,text) to authenticated;
do $$
declare owner_id uuid:=gen_random_uuid(); accountant uuid:=gen_random_uuid(); viewer_id uuid:=gen_random_uuid(); outsider uuid:=gen_random_uuid(); unconfirmed uuid:=gen_random_uuid(); banned uuid:=gen_random_uuid(); anonymous_id uuid:=gen_random_uuid(); o uuid:=gen_random_uuid(); c1 uuid:=gen_random_uuid(); c2 uuid:=gen_random_uuid(); k1 text:=gen_random_uuid()::text; k2 text:=gen_random_uuid()::text;
begin
 insert into auth.users(id,email,email_confirmed_at,banned_until,is_anonymous) values
 (owner_id,owner_id::text||'@example.invalid',now(),null,false),
 (accountant,accountant::text||'@example.invalid',now(),null,false),
 (viewer_id,viewer_id::text||'@example.invalid',now(),null,false),
 (outsider,outsider::text||'@example.invalid',now(),null,false),
 (unconfirmed,unconfirmed::text||'@example.invalid',null,null,false),
 (banned,banned::text||'@example.invalid',now(),now()+interval '1 hour',false),
 (anonymous_id,anonymous_id::text||'@example.invalid',now(),null,true);
 insert into public.fimaac_organizations(id,name,country_code) values(o,'Test','TG');
 insert into public.fimaac_memberships(organization_id,user_id,role) values(o,owner_id,'owner'),(o,accountant,'accountant'),(o,viewer_id,'viewer'),(o,unconfirmed,'owner'),(o,banned,'owner'),(o,anonymous_id,'owner');
 insert into public.fimaac_companies(id,organization_id,name,country_code,currency_code) values(c1,o,'Test A','TG','XOF'),(c2,o,'Test B','TG','XOF');
 insert into public.fimaac_company_access(organization_id,company_id,user_id) values(o,c1,accountant),(o,c1,viewer_id);
 insert into public.fimaac_documents(organization_id,company_id,original_name,storage_key,declared_content_type,size_bytes,uploaded_by) values(o,c1,'A.pdf',k1,'application/pdf',12,owner_id),(o,c2,'B.pdf',k2,'application/pdf',12,owner_id);
 perform set_config('request.jwt.claim.sub',owner_id::text,true); execute 'set local role authenticated';
 if not public.fimaac_can_read_original('fimaac-originals',k1) or not public.fimaac_can_read_original('fimaac-originals',k2) then raise exception 'Propriétaire refusé'; end if;
 if public.fimaac_can_read_original('autre-bucket',k1) or public.fimaac_can_read_original('fimaac-originals',k1||'/autre') or public.fimaac_can_read_original('fimaac-originals',null) or public.fimaac_can_read_original(null,k1) then raise exception 'Objet inconnu accepté'; end if;
 perform set_config('request.jwt.claim.sub',accountant::text,true);
 if not public.fimaac_can_read_original('fimaac-originals',k1) or public.fimaac_can_read_original('fimaac-originals',k2) then raise exception 'Périmètre comptable incorrect'; end if;
 perform set_config('request.jwt.claim.sub',viewer_id::text,true);
 if not public.fimaac_can_read_original('fimaac-originals',k1) or public.fimaac_can_read_original('fimaac-originals',k2) then raise exception 'Périmètre lecteur incorrect'; end if;
 perform set_config('request.jwt.claim.sub',outsider::text,true); if public.fimaac_can_read_original('fimaac-originals',k1) then raise exception 'Utilisateur externe accepté'; end if;
 perform set_config('request.jwt.claim.sub',unconfirmed::text,true); if public.fimaac_can_read_original('fimaac-originals',k1) then raise exception 'Utilisateur non confirmé accepté'; end if;
 perform set_config('request.jwt.claim.sub',banned::text,true); if public.fimaac_can_read_original('fimaac-originals',k1) then raise exception 'Utilisateur banni accepté'; end if;
 perform set_config('request.jwt.claim.sub',anonymous_id::text,true); if public.fimaac_can_read_original('fimaac-originals',k1) then raise exception 'Utilisateur anonyme accepté'; end if;
 execute 'reset role';
 insert into auth.mfa_factors(id,user_id,factor_type,status,created_at,updated_at) values(gen_random_uuid(),accountant,'totp','verified',now(),now());
 perform set_config('request.jwt.claim.sub',accountant::text,true); perform set_config('request.jwt.claims','{"aal":"aal1"}',true); execute 'set local role authenticated';
 if public.fimaac_can_read_original('fimaac-originals',k1) then raise exception 'MFA non vérifié accepté'; end if;
 perform set_config('request.jwt.claims','{"aal":"aal2"}',true); if not public.fimaac_can_read_original('fimaac-originals',k1) then raise exception 'MFA vérifié refusé'; end if;
 execute 'reset role'; delete from public.fimaac_company_access where organization_id=o and company_id=c1 and user_id=accountant; execute 'set local role authenticated';
 if public.fimaac_can_read_original('fimaac-originals',k1) then raise exception 'Accès retiré encore actif'; end if;
 execute 'reset role';
 if has_function_privilege('anon','public.fimaac_can_read_original(text,text)','execute') or (select public from storage.buckets where id='fimaac-originals') then raise exception 'Accès public'; end if;
 if exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and (roles @> array['authenticated']::name[] or roles @> array['public']::name[])) then raise exception 'Politique Storage client inattendue'; end if;
end $$;
rollback;
