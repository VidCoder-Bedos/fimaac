-- Inventaire préparatoire, en lecture seule : aucune suppression ou réparation.
-- Le résultat décrit des métadonnées à un instant donné, jamais les octets.
-- Usage réservé à un service d'exploitation de confiance, hors navigateur.
create function public.fimaac_inventory_originals(p_after text default '', p_limit integer default 100)
returns table(cursor_key text, finding text, document_id uuid, object_id uuid)
language plpgsql stable security definer set search_path=pg_catalog as $$
begin
 if p_after is null or length(p_after)>38 or (p_after<>'' and p_after !~ '^[do]:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')
   or p_limit is null or p_limit not between 1 and 100 then
   raise exception 'Paramètres invalides' using errcode='22023';
 end if;
 return query
 with objects as (
   select s.id,s.name,s.version,s.metadata,s.created_at,s.updated_at
   from storage.objects s where s.bucket_id='fimaac-originals'
 ), entries as (
   select 'd:'||d.id::text as position, d.id as doc_id, s.id as obj_id,
     case
       when s.id is null then 'document_sans_objet'
       when v.document_id is null then 'document_sans_verification'
       when v.storage_object_id is distinct from s.id or v.storage_version is distinct from s.version then 'objet_remplace_ou_version_modifiee'
       when s.metadata->>'size' is null or s.metadata->>'size' !~ '^[0-9]{1,8}$' then 'taille_storage_indisponible'
       when (s.metadata->>'size')::bigint <> d.size_bytes or v.observed_size <> d.size_bytes then 'taille_incoherente'
       else 'metadonnees_concordantes'
     end as statut
   from public.fimaac_documents d
   left join objects s on s.name=d.storage_key
   left join public.fimaac_original_verifications v on v.document_id=d.id
   union all
   select 'o:'||s.id::text, null::uuid, s.id,
     case
       when r.state='pending' and r.expires_at>now() then 'reservation_active'
       when r.state='pending' then 'reservation_expiree'
       when r.state='cancelled' then 'reservation_annulee'
       when r.state='completed' then 'reservation_terminee_sans_document'
       else 'objet_sans_reservation'
     end
   from objects s
   left join public.fimaac_original_reservations r on r.object_key=s.name
   where not exists(select 1 from public.fimaac_documents d where d.storage_key=s.name)
 )
 select e.position,e.statut,e.doc_id,e.obj_id from entries e
 where e.position collate "C" > p_after collate "C"
 order by e.position collate "C" limit p_limit;
end $$;
revoke all on function public.fimaac_inventory_originals(text,integer) from public,anon,authenticated;
grant execute on function public.fimaac_inventory_originals(text,integer) to service_role;
