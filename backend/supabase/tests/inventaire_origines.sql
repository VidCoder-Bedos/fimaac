-- Tests purement synthétiques ; les écritures de cette transaction sont annulées.
begin;
do $$
declare u uuid:=gen_random_uuid(); org uuid:=gen_random_uuid(); company uuid:=gen_random_uuid(); doc uuid:=gen_random_uuid(); obj uuid:=gen_random_uuid(); req uuid:=gen_random_uuid(); k text:=gen_random_uuid()::text; n integer; cursor text; statut text;
begin
 insert into auth.users(id,email,email_confirmed_at) values(u,u::text||'@example.invalid',now());
 insert into public.fimaac_organizations(id,name,country_code) values(org,'Test','TG');
 insert into public.fimaac_memberships(organization_id,user_id,role) values(org,u,'owner');
 insert into public.fimaac_companies(id,organization_id,name,country_code,currency_code) values(company,org,'Test','TG','XOF');
 insert into public.fimaac_documents(id,organization_id,company_id,original_name,storage_key,declared_content_type,size_bytes,uploaded_by) values(doc,org,company,'test.pdf',k,'application/pdf',3,u);
 if (select finding from public.fimaac_inventory_originals('',100) where document_id=doc)<>'document_sans_objet' then raise exception 'Objet manquant non détecté'; end if;
 insert into storage.objects(id,bucket_id,name,version,metadata) values(obj,'fimaac-originals',k,'v1','{"size":3}');
 if (select finding from public.fimaac_inventory_originals('',100) where document_id=doc)<>'document_sans_verification' then raise exception 'Vérification manquante non détectée'; end if;
 insert into public.fimaac_original_reservations(actor_id,request_id,organization_id,company_id,object_key,original_name,declared_content_type,size_bytes,payload_hash,state,expires_at)
 values(u,req,org,company,k,'test.pdf','application/pdf',3,sha256('payload'::bytea),'completed',clock_timestamp()+interval '30 minutes');
 insert into public.fimaac_original_verifications(actor_id,request_id,document_id,storage_object_id,storage_version,observed_size,sha256)
 values(u,req,doc,obj,'v1',3,sha256('abc'::bytea));
 if (select finding from public.fimaac_inventory_originals('',100) where document_id=doc)<>'metadonnees_concordantes' then raise exception 'Métadonnées concordantes non détectées'; end if;
 update storage.objects set version='v2' where id=obj;
 if (select finding from public.fimaac_inventory_originals('',100) where document_id=doc)<>'objet_remplace_ou_version_modifiee' then raise exception 'Version modifiée non détectée'; end if;
 update storage.objects set version='v1',metadata='{"size":"err"}' where id=obj;
 if (select finding from public.fimaac_inventory_originals('',100) where document_id=doc)<>'taille_storage_indisponible' then raise exception 'Taille non disponible non détectée'; end if;
 update storage.objects set metadata='{"size":4}' where id=obj;
 if (select finding from public.fimaac_inventory_originals('',100) where document_id=doc)<>'taille_incoherente' then raise exception 'Taille incohérente non détectée'; end if;
 -- Objet d'une autre réservation, avec transitions sans aucune suppression.
 insert into storage.objects(bucket_id,name,version,metadata) values('fimaac-originals','orphelin','v1','{"size":3}');
 if (select finding from public.fimaac_inventory_originals('',100) where object_id=(select id from storage.objects where name='orphelin'))<>'objet_sans_reservation' then raise exception 'Objet inconnu non détecté'; end if;
 insert into public.fimaac_original_reservations(actor_id,request_id,organization_id,company_id,object_key,original_name,declared_content_type,size_bytes,payload_hash,state,expires_at)
 values(u,gen_random_uuid(),org,company,'orphelin','test.pdf','application/pdf',3,sha256('payload'::bytea),'pending',clock_timestamp()+interval '30 minutes');
 if (select finding from public.fimaac_inventory_originals('',100) where object_id=(select id from storage.objects where name='orphelin'))<>'reservation_active' then raise exception 'Réservation active non détectée'; end if;
 update public.fimaac_original_reservations set created_at=now()-interval '2 hours',expires_at=now()-interval '1 hour' where object_key='orphelin';
 if (select finding from public.fimaac_inventory_originals('',100) where object_id=(select id from storage.objects where name='orphelin'))<>'reservation_expiree' then raise exception 'Expiration non détectée'; end if;
 update public.fimaac_original_reservations set state='cancelled' where object_key='orphelin';
 if (select finding from public.fimaac_inventory_originals('',100) where object_id=(select id from storage.objects where name='orphelin'))<>'reservation_annulee' then raise exception 'Annulation non détectée'; end if;
 update public.fimaac_original_reservations set state='completed' where object_key='orphelin';
 if (select finding from public.fimaac_inventory_originals('',100) where object_id=(select id from storage.objects where name='orphelin'))<>'reservation_terminee_sans_document' then raise exception 'Incohérence non détectée'; end if;
 execute 'set local role service_role';
 select cursor_key into cursor from public.fimaac_inventory_originals('',1);
 select count(*) into n from public.fimaac_inventory_originals(cursor,1);
 if n<>1 or cursor is null then raise exception 'Pagination incohérente'; end if;
 execute 'reset role';
 if has_function_privilege('anon','public.fimaac_inventory_originals(text,integer)','execute') or has_function_privilege('authenticated','public.fimaac_inventory_originals(text,integer)','execute') then raise exception 'Inventaire exposé aux clients'; end if;
 begin perform public.fimaac_inventory_originals('',101); raise exception 'Limite non contrôlée'; exception when invalid_parameter_value then null; end;
 begin perform public.fimaac_inventory_originals('curseur incorrect',1); raise exception 'Curseur non contrôlé'; exception when invalid_parameter_value then null; end;
 begin perform public.fimaac_inventory_originals(null,1); raise exception 'Curseur nul accepté'; exception when invalid_parameter_value then null; end;
 begin perform public.fimaac_inventory_originals('',null); raise exception 'Limite nulle acceptée'; exception when invalid_parameter_value then null; end;
 if (select count(*) from storage.objects where name in(k,'orphelin'))<>2 then raise exception 'Inventaire destructif'; end if;
end $$;
rollback;
