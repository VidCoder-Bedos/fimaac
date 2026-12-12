-- API préparatoire : rejouer sans doublon une création dont le résultat est incertain.
-- Les fonctions restent fermées aux clients jusqu'à validation du parcours complet.
create table public.fimaac_creation_requests (
 actor_id uuid not null references auth.users(id) on delete restrict,
 request_id uuid not null,
 request_kind text not null check (request_kind in ('organization','company')),
 payload_hash bytea not null check (octet_length(payload_hash)=32),
 organization_id uuid not null references public.fimaac_organizations(id) on delete restrict,
 company_id uuid references public.fimaac_companies(id) on delete restrict,
 created_at timestamptz not null default clock_timestamp(),
 primary key(actor_id, request_id),
 check ((request_kind='organization' and company_id is null) or (request_kind='company' and company_id is not null))
);
alter table public.fimaac_creation_requests enable row level security;
revoke all on public.fimaac_creation_requests from public, anon, authenticated;

create function public.fimaac_create_organization_once(p_request_id uuid, p_name text, p_country_code text)
returns uuid language plpgsql security definer set search_path = pg_catalog as $$
declare u uuid:=auth.uid(); h bytea; r public.fimaac_creation_requests%rowtype; result uuid;
begin
 if not public.fimaac_active_account() or not public.fimaac_mfa_satisfied() then raise exception 'Accès refusé' using errcode='42501'; end if;
 if p_request_id is null or p_name is null or length(trim(p_name)) not between 1 and 200 or p_country_code is null or p_country_code !~ '^[A-Z]{2}$' then raise exception 'Données invalides' using errcode='22023'; end if;
 h:=sha256(convert_to(jsonb_build_array('organization',p_name,p_country_code)::text,'UTF8'));
 perform pg_advisory_xact_lock(hashtextextended('fimaac:onboarding:' || u::text || ':' || p_request_id::text,0));
 select * into r from public.fimaac_creation_requests where actor_id=u and request_id=p_request_id;
 if found then
   if r.request_kind <> 'organization' or r.payload_hash <> h then raise exception 'Identifiant déjà utilisé' using errcode='22023'; end if;
   perform 1 from public.fimaac_memberships where organization_id=r.organization_id and user_id=u for share;
   if not found then raise exception 'Accès refusé' using errcode='42501'; end if;
   return r.organization_id;
 end if;
 result:=public.fimaac_create_organization(p_name,p_country_code);
 insert into public.fimaac_creation_requests(actor_id,request_id,request_kind,payload_hash,organization_id) values(u,p_request_id,'organization',h,result);
 return result;
end $$;
revoke all on function public.fimaac_create_organization_once(uuid,text,text) from public,anon,authenticated;

create function public.fimaac_create_company_once(p_request_id uuid,p_organization_id uuid,p_name text,p_country_code text,p_currency_code text)
returns uuid language plpgsql security definer set search_path = pg_catalog as $$
declare u uuid:=auth.uid(); h bytea; r public.fimaac_creation_requests%rowtype; result uuid;
begin
 if not public.fimaac_active_account() or not public.fimaac_mfa_satisfied() then raise exception 'Accès refusé' using errcode='42501'; end if;
 if p_request_id is null or p_organization_id is null or p_name is null or length(trim(p_name)) not between 1 and 200 or p_country_code is null or p_country_code !~ '^[A-Z]{2}$' or p_currency_code is null or p_currency_code !~ '^[A-Z]{3}$' then raise exception 'Données invalides' using errcode='22023'; end if;
 perform 1 from public.fimaac_memberships where organization_id=p_organization_id and user_id=u and role in ('owner','admin') for share;
 if not found then raise exception 'Accès refusé' using errcode='42501'; end if;
 h:=sha256(convert_to(jsonb_build_array('company',p_organization_id,p_name,p_country_code,p_currency_code)::text,'UTF8'));
 perform pg_advisory_xact_lock(hashtextextended('fimaac:onboarding:' || u::text || ':' || p_request_id::text,0));
 select * into r from public.fimaac_creation_requests where actor_id=u and request_id=p_request_id;
 if found then
   if r.request_kind <> 'company' or r.payload_hash <> h then raise exception 'Identifiant déjà utilisé' using errcode='22023'; end if;
   return r.company_id;
 end if;
 result:=public.fimaac_create_company(p_organization_id,p_name,p_country_code,p_currency_code);
 insert into public.fimaac_creation_requests(actor_id,request_id,request_kind,payload_hash,organization_id,company_id) values(u,p_request_id,'company',h,p_organization_id,result);
 return result;
end $$;
revoke all on function public.fimaac_create_company_once(uuid,uuid,text,text,text) from public,anon,authenticated;
