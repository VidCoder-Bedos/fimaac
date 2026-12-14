-- Exercice CI uniquement : vérifie des métadonnées, pas des octets Storage.
do $$
begin
 if current_database() not in ('fimaac_test','fimaac_restore') then raise exception 'Base jetable attendue'; end if;
 if (select count(*) from public.fimaac_documents)<>2 or (select count(*) from public.fimaac_original_verifications)<>2 or (select count(*) from storage.objects)<>2 then raise exception 'Jeu d’originaux incomplet'; end if;
 if (select count(*) from public.fimaac_documents d
     join public.fimaac_original_verifications v on v.document_id=d.id
     join public.fimaac_original_reservations r on r.actor_id=v.actor_id and r.request_id=v.request_id
     join storage.objects o on o.id=v.storage_object_id and o.name=d.storage_key and o.bucket_id='fimaac-originals' and o.version=v.storage_version
     where r.state='completed' and r.company_id=d.company_id and v.observed_size=d.size_bytes and v.observed_size=3
       and ((d.original_name='alpha-synthetique.txt' and v.sha256=sha256(convert_to('abc','UTF8')))
         or (d.original_name='bravo-synthetique.txt' and v.sha256=sha256(convert_to('xyz','UTF8')))))<>2 then
   raise exception 'Métadonnées synthétiques incohérentes';
 end if;
end $$;
