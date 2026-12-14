-- Protocole préparatoire pour un service de confiance, non raccordé ni ouvert.
-- L'empreinte et l'identité ne sont fiables que si ce service vérifie lui-même
-- le jeton, les octets et la version de l'objet ; PostgreSQL ne le fait pas.
alter table public.fimaac_original_reservations drop constraint fimaac_original_reservations_state_check;
alter table public.fimaac_original_reservations add constraint fimaac_original_reservations_state_check check(state in ('pending','cancelled','completed'));

create table public.fimaac_original_verifications (
 actor_id uuid not null,
 request_id uuid not null,
 document_id uuid not null unique references public.fimaac_documents(id) on delete restrict,
 storage_object_id uuid not null,
 storage_version text not null check(length(storage_version) between 1 and 255),
 observed_size bigint not null check(observed_size between 1 and 52428800),
 sha256 bytea not null check(octet_length(sha256)=32),
 verified_at timestamptz not null default clock_timestamp(),
 primary key(actor_id,request_id),
 foreign key(actor_id,request_id) references public.fimaac_original_reservations(actor_id,request_id) on delete restrict
);
alter table public.fimaac_original_verifications enable row level security;
revoke all on public.fimaac_original_verifications from public,anon,authenticated;

-- Appel uniquement par un service de confiance après vérification de l'identité
-- et lecture intégrale de la version exacte via Storage. Aucune API HTTP ici.
create function public.fimaac_finish_verified_original(p_actor uuid,p_request_id uuid,p_aal text,p_object_id uuid,p_version text,p_size bigint,p_sha256 bytea)
returns uuid language plpgsql security definer set search_path=pg_catalog as $$
declare r public.fimaac_original_reservations%rowtype; v public.fimaac_original_verifications%rowtype; role_name text; metadata_size text; doc uuid;
begin
 if p_actor is null or p_request_id is null or p_object_id is null or p_version is null or length(p_version) not between 1 and 255
    or p_size is null or p_size not between 1 and 52428800 or p_sha256 is null or octet_length(p_sha256)<>32 then raise exception 'Données invalides' using errcode='22023'; end if;
 if not exists(select 1 from auth.users u where u.id=p_actor and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<now()) and not coalesce(u.is_anonymous,false))
   or (exists(select 1 from auth.mfa_factors f where f.user_id=p_actor and f.status='verified') and coalesce(p_aal,'')<>'aal2') then
   raise exception 'Accès refusé' using errcode='42501'; end if;
 -- L'appartenance et l'attribution sont verrouillées avant le verrou acteur,
 -- dans le même ordre que la réservation et la révocation des accès.
 select * into r from public.fimaac_original_reservations rr where rr.actor_id=p_actor and rr.request_id=p_request_id;
 if not found then raise exception 'Accès refusé' using errcode='42501'; end if;
 select m.role into role_name from public.fimaac_memberships m where m.organization_id=r.organization_id and m.user_id=p_actor and m.role in ('owner','admin','accountant') for share;
 if not found then raise exception 'Accès refusé' using errcode='42501'; end if;
 if role_name='accountant' then
   perform 1 from public.fimaac_company_access a where a.organization_id=r.organization_id and a.company_id=r.company_id and a.user_id=p_actor for key share;
   if not found then raise exception 'Accès refusé' using errcode='42501'; end if;
 end if;
 perform pg_advisory_xact_lock(hashtextextended('fimaac:original-reservation:' || p_actor::text,0));
 select * into r from public.fimaac_original_reservations rr where rr.actor_id=p_actor and rr.request_id=p_request_id for update;
 if r.state='completed' then
   select * into v from public.fimaac_original_verifications vv where vv.actor_id=p_actor and vv.request_id=p_request_id;
   if not found or v.storage_object_id<>p_object_id or v.storage_version<>p_version or v.observed_size<>p_size or v.sha256<>p_sha256 then
     raise exception 'Résultat de vérification différent' using errcode='22023'; end if;
   return v.document_id;
 end if;
 if r.state<>'pending' or r.expires_at<=clock_timestamp() or r.size_bytes<>p_size then raise exception 'Réservation inactive ou taille incorrecte' using errcode='22023'; end if;
 -- Verrouille la ligne Storage durant la transaction ; cela ne prouve pas l'intégrité
 -- physique des octets ni une sauvegarde de l'objet sous-jacent.
 select s.metadata->>'size' into metadata_size from storage.objects s
 where s.id=p_object_id and s.bucket_id='fimaac-originals' and s.name=r.object_key and s.version=p_version for share;
 if not found or metadata_size is null or metadata_size !~ '^[0-9]{1,8}$' then raise exception 'Objet introuvable ou taille indisponible' using errcode='22023'; end if;
 if metadata_size::bigint<>p_size then raise exception 'Taille Storage incohérente' using errcode='22023'; end if;
 insert into public.fimaac_documents(organization_id,company_id,original_name,storage_key,declared_content_type,size_bytes,uploaded_by)
 values(r.organization_id,r.company_id,r.original_name,r.object_key,r.declared_content_type,p_size,p_actor) returning id into doc;
 insert into public.fimaac_original_verifications(actor_id,request_id,document_id,storage_object_id,storage_version,observed_size,sha256)
 values(p_actor,p_request_id,doc,p_object_id,p_version,p_size,p_sha256);
 update public.fimaac_original_reservations rr set state='completed' where rr.actor_id=p_actor and rr.request_id=p_request_id;
 return doc;
end $$;
revoke all on function public.fimaac_finish_verified_original(uuid,uuid,text,uuid,text,bigint,bytea) from public,anon,authenticated;
grant execute on function public.fimaac_finish_verified_original(uuid,uuid,text,uuid,text,bigint,bytea) to service_role;
