-- Uniquement l'exercice isolé : pas de nom ni de clé d'objet dans l'inventaire.
select json_build_object('version',1,'documents',json_agg(json_build_object('id',d.id,'taille',v.observed_size,'sha256',encode(v.sha256,'hex')) order by d.id))
from public.fimaac_documents d join public.fimaac_original_verifications v on v.document_id=d.id
where current_database() in ('fimaac_test','fimaac_restore');
