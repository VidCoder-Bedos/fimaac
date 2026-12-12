-- Socle initial : aucune donnée de démonstration et aucun droit d'écriture client.
-- La création d'organisation et l'attribution des membres nécessiteront un
-- parcours serveur autorisé et audité avant leur ouverture à l'application.
create table public.fimaac_organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 200),
  country_code text not null check (country_code ~ '^[A-Z]{2}$'),
  created_at timestamptz not null default now()
);

create table public.fimaac_memberships (
  organization_id uuid not null references public.fimaac_organizations(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete restrict,
  role text not null check (role in ('owner', 'admin', 'accountant', 'viewer')),
  created_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);
create index fimaac_memberships_user_id_idx on public.fimaac_memberships (user_id);

alter table public.fimaac_organizations enable row level security;
alter table public.fimaac_memberships enable row level security;
revoke all on public.fimaac_organizations, public.fimaac_memberships from public, anon, authenticated;
grant select on public.fimaac_organizations, public.fimaac_memberships to authenticated;

create policy memberships_read_self on public.fimaac_memberships
  for select to authenticated using (user_id = (select auth.uid()));
create policy organizations_read_member on public.fimaac_organizations
  for select to authenticated using (
    exists (
      select 1 from public.fimaac_memberships m
      where m.organization_id = fimaac_organizations.id
        and m.user_id = (select auth.uid())
    )
  );
