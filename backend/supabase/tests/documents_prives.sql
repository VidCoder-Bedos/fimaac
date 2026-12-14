-- Exécuter seulement sur une base de test ou vide ; données synthétiques annulées.
begin;
do $$
declare u1 uuid := gen_random_uuid(); u2 uuid := gen_random_uuid(); o1 uuid := gen_random_uuid(); o2 uuid := gen_random_uuid(); c1 uuid := gen_random_uuid(); c2 uuid := gen_random_uuid(); d1 uuid := gen_random_uuid(); d2 uuid := gen_random_uuid(); k1 text := gen_random_uuid()::text; k2 text := gen_random_uuid()::text; blocked boolean; affected integer;
begin
 insert into auth.users(id,email,email_confirmed_at) values(u1,u1::text||'@example.invalid',now()),(u2,u2::text||'@example.invalid',now());
 insert into public.fimaac_organizations(id,name,country_code) values(o1,'Test A','TG'),(o2,'Test B','TG');
 insert into public.fimaac_memberships(organization_id,user_id,role) values(o1,u1,'owner'),(o2,u2,'owner');
 insert into public.fimaac_companies(id,organization_id,name,country_code,currency_code) values(c1,o1,'Test A','TG','XOF'),(c2,o2,'Test B','TG','XOF');
 insert into public.fimaac_documents(id,organization_id,company_id,original_name,storage_key,declared_content_type,size_bytes,uploaded_by) values(d1,o1,c1,'A.pdf',k1,'application/pdf',12,u1),(d2,o2,c2,'B.pdf',k2,'application/pdf',12,u2);
 insert into storage.objects(bucket_id,name) values('fimaac-originals',k1),('fimaac-originals',k2);
 if not exists(select 1 from storage.buckets where id='fimaac-originals' and public=false and file_size_limit=52428800) then raise exception 'Bucket absent ou public'; end if;
 blocked := false; begin insert into public.fimaac_documents(organization_id,company_id,original_name,storage_key,declared_content_type,size_bytes,uploaded_by) values(o1,c2,'Invalide',gen_random_uuid()::text,'text/plain',12,u1); exception when foreign_key_violation then blocked := true; end; if not blocked then raise exception 'Entreprise externe acceptée'; end if;
 perform set_config('request.jwt.claim.sub',u1::text,true); execute 'set local role authenticated';
 if not exists(select 1 from public.fimaac_documents where id=d1) or exists(select 1 from public.fimaac_documents where id=d2) then raise exception 'Isolation métadonnées échouée'; end if;
 if exists(select 1 from storage.objects where bucket_id='fimaac-originals' and name in (k1,k2)) then raise exception 'Objets exposés prématurément'; end if;
 -- La RLS doit refuser toute opération sur les originaux, même pour le propriétaire.
 blocked := false; begin insert into storage.objects(bucket_id,name) values('fimaac-originals',gen_random_uuid()::text); exception when insufficient_privilege then blocked := true; end; if not blocked then raise exception 'Insertion Storage autorisée'; end if;
 affected := 0; begin update storage.objects set name = gen_random_uuid()::text where bucket_id='fimaac-originals' and name=k1; get diagnostics affected = row_count; exception when insufficient_privilege then null; end; if affected <> 0 then raise exception 'Modification Storage autorisée'; end if;
 affected := 0; begin delete from storage.objects where bucket_id='fimaac-originals' and name=k1; get diagnostics affected = row_count; exception when insufficient_privilege then null; end; if affected <> 0 then raise exception 'Suppression Storage autorisée'; end if;
 execute 'reset role'; execute 'set local role anon';
 if exists(select 1 from storage.objects where bucket_id='fimaac-originals' and name in (k1,k2)) then raise exception 'Objets accessibles anonymement'; end if;
 blocked := false; begin insert into storage.objects(bucket_id,name) values('fimaac-originals',gen_random_uuid()::text); exception when insufficient_privilege then blocked := true; end; if not blocked then raise exception 'Insertion Storage anonyme autorisée'; end if;
 affected := 0; begin update storage.objects set name = gen_random_uuid()::text where bucket_id='fimaac-originals' and name=k1; get diagnostics affected = row_count; exception when insufficient_privilege then null; end; if affected <> 0 then raise exception 'Modification Storage anonyme autorisée'; end if;
 affected := 0; begin delete from storage.objects where bucket_id='fimaac-originals' and name=k1; get diagnostics affected = row_count; exception when insufficient_privilege then null; end; if affected <> 0 then raise exception 'Suppression Storage anonyme autorisée'; end if;
 execute 'reset role'; execute 'set local role authenticated';
 if has_table_privilege('authenticated','public.fimaac_documents','insert') or has_table_privilege('anon','public.fimaac_documents','select') then raise exception 'Privilèges excessifs'; end if;
 execute 'reset role';
end $$;
rollback;
