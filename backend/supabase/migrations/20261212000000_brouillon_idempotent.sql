-- Préparation : rejouer une demande de brouillon sans créer deux écritures.
-- L'API est volontairement fermée aux clients jusqu'au parcours complet.
create table public.fimaac_draft_requests (
  actor_id uuid not null references auth.users(id) on delete restrict,
  request_id uuid not null,
  payload_hash bytea not null check (octet_length(payload_hash)=32),
  draft_id uuid not null references public.fimaac_entry_drafts(id) on delete restrict,
  created_at timestamptz not null default clock_timestamp(),
  primary key (actor_id, request_id)
);
alter table public.fimaac_draft_requests enable row level security;
revoke all on public.fimaac_draft_requests from public, anon, authenticated;

create function public.fimaac_create_entry_draft_once(
  p_request_id uuid, p_journal_id uuid, p_entry_date date, p_label text, p_lines jsonb
) returns uuid language plpgsql security definer set search_path = pg_catalog as $$
declare
  v_user uuid := auth.uid(); v_org uuid; v_company uuid; v_role text;
  v_hash bytea; v_previous_hash bytea; v_entry uuid;
begin
  if not public.fimaac_mfa_satisfied() or v_user is null or not exists (
    select 1 from auth.users u where u.id=v_user and u.email_confirmed_at is not null
      and (u.banned_until is null or u.banned_until < now()) and not coalesce(u.is_anonymous,false)
  ) then raise exception 'Accès refusé' using errcode='42501'; end if;
  if p_request_id is null or p_journal_id is null or p_entry_date is null or p_label is null
     or length(trim(p_label)) not between 1 and 500 or p_lines is null
     or jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) not between 1 and 100 then
    raise exception 'Données invalides' using errcode='22023';
  end if;
  -- Revalider et verrouiller les droits même lorsque le résultat existe déjà.
  select j.organization_id,j.company_id,m.role into v_org,v_company,v_role
  from public.fimaac_journals j join public.fimaac_memberships m on m.organization_id=j.organization_id
  where j.id=p_journal_id and m.user_id=v_user and m.role in ('owner','admin','accountant') for share of m;
  if not found then raise exception 'Accès refusé' using errcode='42501'; end if;
  if v_role='accountant' then
    perform 1 from public.fimaac_company_access a where a.organization_id=v_org and a.company_id=v_company and a.user_id=v_user for key share;
    if not found then raise exception 'Accès refusé' using errcode='42501'; end if;
  end if;
  v_hash := sha256(convert_to(jsonb_build_array(p_journal_id,p_entry_date,p_label,p_lines)::text,'UTF8'));
  perform pg_advisory_xact_lock(hashtextextended('fimaac:draft:' || v_user::text || ':' || p_request_id::text, 0));
  select r.payload_hash,r.draft_id into v_previous_hash,v_entry
    from public.fimaac_draft_requests r where r.actor_id=v_user and r.request_id=p_request_id;
  if found then
    if v_hash <> v_previous_hash then raise exception 'Identifiant déjà utilisé pour une autre demande' using errcode='22023'; end if;
    return v_entry;
  end if;
  v_entry := public.fimaac_create_entry_draft(p_journal_id,p_entry_date,p_label,p_lines);
  insert into public.fimaac_draft_requests(actor_id,request_id,payload_hash,draft_id) values(v_user,p_request_id,v_hash,v_entry);
  return v_entry;
end $$;
revoke all on function public.fimaac_create_entry_draft_once(uuid,uuid,date,text,jsonb) from public, anon, authenticated;
