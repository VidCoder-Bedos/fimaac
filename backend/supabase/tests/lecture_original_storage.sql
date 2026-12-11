-- Candidate testée uniquement dans cette transaction. Elle n'est pas déployée.
-- Le vrai service Storage doit encore être testé par HTTP avant toute ouverture.
begin;
grant execute on function public.fimaac_can_read_original(text,text) to authenticated;
create policy fimaac_test_download_only on storage.objects for select to authenticated using (
  storage.allow_only_operation('object.get_authenticated')
  and public.fimaac_can_read_original(bucket_id,name)
);
do $$
declare owner_id uuid:=gen_random_uuid(); accountant uuid:=gen_random_uuid(); outsider uuid:=gen_random_uuid(); o uuid:=gen_random_uuid(); c1 uuid:=gen_random_uuid(); c2 uuid:=gen_random_uuid(); k1 text:=gen_random_uuid()::text; k2 text:=gen_random_uuid()::text; operation text;
begin
 insert into auth.users(id,email,email_confirmed_at) values(owner_id,owner_id::text||'@example.invalid',now()),(accountant,accountant::text||'@example.invalid',now()),(outsider,outsider::text||'@example.invalid',now());
 insert into public.fimaac_organizations(id,name,country_code) values(o,'Test','TG');
 insert into public.fimaac_memberships(organization_id,user_id,role) values(o,owner_id,'owner'),(o,accountant,'accountant');
 insert into public.fimaac_companies(id,organization_id,name,country_code,currency_code) values(c1,o,'A','TG','XOF'),(c2,o,'B','TG','XOF');
 insert into public.fimaac_company_access(organization_id,company_id,user_id) values(o,c1,accountant);
 insert into public.fimaac_documents(organization_id,company_id,original_name,storage_key,declared_content_type,size_bytes,uploaded_by) values(o,c1,'A.pdf',k1,'application/pdf',12,owner_id),(o,c2,'B.pdf',k2,'application/pdf',12,owner_id);
 insert into storage.objects(bucket_id,name) values('fimaac-originals',k1),('fimaac-originals',k2);
 perform set_config('request.jwt.claim.sub',accountant::text,true); perform set_config('storage.operation','storage.object.get_authenticated',true); execute 'set local role authenticated';
 if not exists(select 1 from storage.objects where bucket_id='fimaac-originals' and name=k1) or exists(select 1 from storage.objects where bucket_id='fimaac-originals' and name=k2) then raise exception 'Téléchargement hors dossier ou refusé'; end if;
 foreach operation in array array['storage.object.list','storage.object.list_v2','storage.object.sign','storage.object.sign_many','storage.object.get_authenticated_info','object.get_authenticated_info','storage.object.delete_many','storage.object.copy','storage.render.image_authenticated','storage.s3.object.get',''] loop
   perform set_config('storage.operation',operation,true);
   if exists(select 1 from storage.objects where bucket_id='fimaac-originals' and name in(k1,k2)) then raise exception 'Opération non autorisée : %',operation; end if;
 end loop;
 perform set_config('storage.operation','object.get_authenticated',true);
 perform set_config('request.jwt.claim.sub',outsider::text,true); if exists(select 1 from storage.objects where bucket_id='fimaac-originals' and name=k1) then raise exception 'Utilisateur extérieur autorisé'; end if;
 execute 'reset role'; insert into auth.mfa_factors(id,user_id,factor_type,status,created_at,updated_at) values(gen_random_uuid(),accountant,'totp','verified',now(),now());
 perform set_config('request.jwt.claim.sub',accountant::text,true); perform set_config('request.jwt.claims','{"aal":"aal1"}',true); execute 'set local role authenticated';
 if exists(select 1 from storage.objects where bucket_id='fimaac-originals' and name=k1) then raise exception 'MFA non vérifié accepté'; end if;
 perform set_config('request.jwt.claims','{"aal":"aal2"}',true); if not exists(select 1 from storage.objects where bucket_id='fimaac-originals' and name=k1) then raise exception 'MFA vérifié refusé'; end if;
 execute 'reset role'; delete from public.fimaac_company_access where organization_id=o and company_id=c1 and user_id=accountant; execute 'set local role authenticated';
 if exists(select 1 from storage.objects where bucket_id='fimaac-originals' and name=k1) then raise exception 'Accès révoqué toujours visible'; end if;
 execute 'reset role'; execute 'set local role anon'; if exists(select 1 from storage.objects where bucket_id='fimaac-originals' and name=k1) then raise exception 'Objet public'; end if; execute 'reset role';
end $$;
rollback;
