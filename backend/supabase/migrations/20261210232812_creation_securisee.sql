-- Créations atomiques, auteur dérivé de la session et journal côté serveur.
create table public.fimaac_security_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.fimaac_organizations(id) on delete restrict,
  actor_id uuid not null references auth.users(id) on delete restrict,
  event_type text not null check (event_type in ('organization_created', 'company_created')),
  subject_id uuid not null,
  created_at timestamptz not null default now()
);
create index fimaac_security_events_org_idx on public.fimaac_security_events (organization_id, created_at);
alter table public.fimaac_security_events enable row level security;
revoke all on public.fimaac_security_events from public, anon, authenticated;

create function public.fimaac_create_organization(p_name text, p_country_code text)
returns uuid language plpgsql security definer set search_path = pg_catalog as $$
declare v_user uuid := auth.uid(); v_org uuid;
begin
  if v_user is null or not exists (
    select 1 from auth.users u where u.id = v_user and u.email_confirmed_at is not null
      and (u.banned_until is null or u.banned_until < now()) and not coalesce(u.is_anonymous, false)
  ) then raise exception 'Authentification vérifiée requise' using errcode = '42501'; end if;
  if p_name is null or length(trim(p_name)) not between 1 and 200 or p_country_code is null or p_country_code !~ '^[A-Z]{2}$' then
    raise exception 'Données invalides' using errcode = '22023';
  end if;
  insert into public.fimaac_organizations (name, country_code) values (trim(p_name), p_country_code) returning id into v_org;
  insert into public.fimaac_memberships (organization_id, user_id, role) values (v_org, v_user, 'owner');
  insert into public.fimaac_security_events (organization_id, actor_id, event_type, subject_id) values (v_org, v_user, 'organization_created', v_org);
  return v_org;
end $$;
revoke all on function public.fimaac_create_organization(text, text) from public, anon, authenticated;
grant execute on function public.fimaac_create_organization(text, text) to authenticated;

create function public.fimaac_create_company(p_organization_id uuid, p_name text, p_country_code text, p_currency_code text)
returns uuid language plpgsql security definer set search_path = pg_catalog as $$
declare v_user uuid := auth.uid(); v_company uuid;
begin
  if v_user is null or not exists (
    select 1 from auth.users u where u.id = v_user and u.email_confirmed_at is not null
      and (u.banned_until is null or u.banned_until < now()) and not coalesce(u.is_anonymous, false)
  ) or not exists (
    select 1 from public.fimaac_memberships m where m.organization_id = p_organization_id
      and m.user_id = v_user and m.role in ('owner', 'admin')
  ) then raise exception 'Accès refusé' using errcode = '42501'; end if;
  if p_name is null or length(trim(p_name)) not between 1 and 200 or p_country_code is null or p_country_code !~ '^[A-Z]{2}$'
    or p_currency_code is null or p_currency_code !~ '^[A-Z]{3}$' then
    raise exception 'Données invalides' using errcode = '22023';
  end if;
  insert into public.fimaac_companies (organization_id, name, country_code, currency_code)
    values (p_organization_id, trim(p_name), p_country_code, p_currency_code) returning id into v_company;
  insert into public.fimaac_security_events (organization_id, actor_id, event_type, subject_id)
    values (p_organization_id, v_user, 'company_created', v_company);
  return v_company;
end $$;
revoke all on function public.fimaac_create_company(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.fimaac_create_company(uuid, text, text, text) to authenticated;
