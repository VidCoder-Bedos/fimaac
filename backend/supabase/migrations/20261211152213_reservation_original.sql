-- Préparation d'un téléversement privé : aucun droit client ni politique Storage.
-- Les noms et types de contenu sont déclaratifs ; aucune validation d'octets.
create table public.fimaac_original_reservations (
 actor_id uuid not null references auth.users(id) on delete restrict,
 request_id uuid not null,
 organization_id uuid not null,
 company_id uuid not null,
 object_key text not null unique,
 original_name text not null check(length(trim(original_name)) between 1 and 255),
 declared_content_type text not null check(length(trim(declared_content_type)) between 1 and 255),
 size_bytes bigint not null check(size_bytes between 1 and 52428800),
 payload_hash bytea not null check(octet_length(payload_hash)=32),
 state text not null default 'pending' check(state in ('pending','cancelled')),
 created_at timestamptz not null default clock_timestamp(),
 expires_at timestamptz not null,
 primary key(actor_id,request_id),
 foreign key(organization_id,company_id) references public.fimaac_companies(organization_id,id) on delete restrict,
 check(expires_at > created_at)
);
create index fimaac_original_reservations_actor_time_idx on public.fimaac_original_reservations(actor_id,created_at desc);
alter table public.fimaac_original_reservations enable row level security;
revoke all on public.fimaac_original_reservations from public,anon,authenticated;

create function public.fimaac_reserve_original(p_request_id uuid,p_company_id uuid,p_original_name text,p_content_type text,p_size bigint)
returns table(object_key text,expires_at timestamptz)
language plpgsql security definer set search_path=pg_catalog as $$
declare u uuid:=auth.uid(); org uuid; role_name text; h bytea; existing public.fimaac_original_reservations%rowtype; key text; expiry timestamptz;
begin
 if not public.fimaac_active_account() or not public.fimaac_mfa_satisfied() then raise exception 'Accès refusé' using errcode='42501'; end if;
 if p_request_id is null or p_company_id is null or p_original_name is null or length(trim(p_original_name)) not between 1 and 255
   or p_content_type is null or length(trim(p_content_type)) not between 1 and 255 or p_size is null or p_size not between 1 and 52428800 then
   raise exception 'Données invalides' using errcode='22023'; end if;
 select c.organization_id,m.role into org,role_name from public.fimaac_companies c join public.fimaac_memberships m on m.organization_id=c.organization_id
 where c.id=p_company_id and m.user_id=u and m.role in ('owner','admin','accountant') for share of m;
 if not found then raise exception 'Accès refusé' using errcode='42501'; end if;
 if role_name='accountant' then
   perform 1 from public.fimaac_company_access a where a.organization_id=org and a.company_id=p_company_id and a.user_id=u for key share;
   if not found then raise exception 'Accès refusé' using errcode='42501'; end if;
 end if;
 -- Un seul verrou acteur protège à la fois les limites et l'idempotence.
 perform pg_advisory_xact_lock(hashtextextended('fimaac:original-reservation:' || u::text,0));
 h:=sha256(convert_to(jsonb_build_array(p_company_id,p_original_name,p_content_type,p_size)::text,'UTF8'));
 select * into existing from public.fimaac_original_reservations r where r.actor_id=u and r.request_id=p_request_id;
 if found then
   if existing.payload_hash <> h then raise exception 'Identifiant déjà utilisé' using errcode='22023'; end if;
   if existing.state <> 'pending' or existing.expires_at <= clock_timestamp() then raise exception 'Réservation inactive' using errcode='22023'; end if;
   return query select existing.object_key,existing.expires_at; return;
 end if;
 if (select count(*) from public.fimaac_original_reservations r where r.actor_id=u and r.created_at > clock_timestamp()-interval '1 hour') >= 20
   or (select count(*) from public.fimaac_original_reservations r where r.actor_id=u and r.state='pending' and r.expires_at > clock_timestamp()) >= 5 then
   raise exception 'Limite de réservation atteinte' using errcode='P0001'; end if;
 key:=org::text || '/' || p_company_id::text || '/' || gen_random_uuid()::text;
 expiry:=clock_timestamp()+interval '30 minutes';
 insert into public.fimaac_original_reservations(actor_id,request_id,organization_id,company_id,object_key,original_name,declared_content_type,size_bytes,payload_hash,expires_at)
 values(u,p_request_id,org,p_company_id,key,p_original_name,p_content_type,p_size,h,expiry);
 return query select key,expiry;
end $$;
revoke all on function public.fimaac_reserve_original(uuid,uuid,text,text,bigint) from public,anon,authenticated;

-- Ne crée aucune autorisation à lui seul : réservé aux futures politiques auditées.
create function public.fimaac_can_upload_original(p_bucket text,p_key text)
returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select coalesce(p_bucket='fimaac-originals' and p_key is not null and public.fimaac_active_account() and public.fimaac_mfa_satisfied()
 and exists(select 1 from public.fimaac_original_reservations r
   join public.fimaac_memberships m on m.organization_id=r.organization_id and m.user_id=r.actor_id
   where r.actor_id=(select auth.uid()) and r.object_key=p_key and r.state='pending' and r.expires_at>now()
   and (m.role in ('owner','admin') or (m.role='accountant' and exists(select 1 from public.fimaac_company_access a
     where a.organization_id=r.organization_id and a.company_id=r.company_id and a.user_id=r.actor_id))))
 and not exists(select 1 from storage.objects s where s.bucket_id=p_bucket and s.name=p_key),false);
$$;
revoke all on function public.fimaac_can_upload_original(text,text) from public,anon,authenticated;

create function public.fimaac_cancel_original_reservation(p_request_id uuid)
returns boolean language plpgsql security definer set search_path=pg_catalog as $$
declare u uuid:=auth.uid(); n integer;
begin
 if not public.fimaac_active_account() or not public.fimaac_mfa_satisfied() then raise exception 'Accès refusé' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended('fimaac:original-reservation:' || u::text,0));
 update public.fimaac_original_reservations r set state='cancelled' where r.actor_id=u and r.request_id=p_request_id and r.state='pending';
 get diagnostics n=row_count; return n=1;
end $$;
revoke all on function public.fimaac_cancel_original_reservation(uuid) from public,anon,authenticated;
