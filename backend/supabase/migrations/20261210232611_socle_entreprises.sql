-- Dossiers d'entreprises rattachés à une organisation, sans écriture client.
create table public.fimaac_companies (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.fimaac_organizations(id) on delete restrict,
  name text not null check (length(trim(name)) between 1 and 200),
  country_code text not null check (country_code ~ '^[A-Z]{2}$'),
  currency_code text not null check (currency_code ~ '^[A-Z]{3}$'),
  created_at timestamptz not null default now(),
  unique (organization_id, id)
);
create index fimaac_companies_organization_id_idx on public.fimaac_companies (organization_id);
alter table public.fimaac_companies enable row level security;
revoke all on public.fimaac_companies from public, anon, authenticated;
grant select on public.fimaac_companies to authenticated;
create policy companies_read_member on public.fimaac_companies
  for select to authenticated using (
    exists (
      select 1 from public.fimaac_memberships m
      where m.organization_id = fimaac_companies.organization_id
        and m.user_id = (select auth.uid())
    )
  );
