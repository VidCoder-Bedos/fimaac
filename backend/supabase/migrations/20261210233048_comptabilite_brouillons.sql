-- Socle comptable volontairement limité aux brouillons ; aucune comptabilisation.
create table public.fimaac_journals (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null,
 company_id uuid not null, code text not null check (length(trim(code)) between 1 and 20),
 name text not null check (length(trim(name)) between 1 and 200),
 foreign key (organization_id, company_id) references public.fimaac_companies (organization_id, id) on delete restrict,
 unique (organization_id, company_id, id), unique (company_id, code)
);
create table public.fimaac_entry_drafts (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null, company_id uuid not null, journal_id uuid not null,
 entry_date date not null, label text not null check (length(trim(label)) between 1 and 500),
 created_by uuid not null references auth.users(id) on delete restrict, created_at timestamptz not null default now(),
 foreign key (organization_id, company_id, journal_id) references public.fimaac_journals (organization_id, company_id, id) on delete restrict,
 unique (organization_id, company_id, id)
);
create table public.fimaac_entry_draft_lines (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null, company_id uuid not null, entry_id uuid not null,
 line_number integer not null check (line_number > 0), account_code text not null check (length(trim(account_code)) between 1 and 30),
 direction text not null check (direction in ('debit', 'credit')),
 amount_minor bigint not null check (amount_minor > 0),
 foreign key (organization_id, company_id, entry_id) references public.fimaac_entry_drafts (organization_id, company_id, id) on delete restrict,
 unique (entry_id, line_number)
);
create index fimaac_journals_org_idx on public.fimaac_journals (organization_id, company_id);
create index fimaac_entry_drafts_journal_idx on public.fimaac_entry_drafts (organization_id, company_id, journal_id);
create index fimaac_entry_draft_lines_entry_idx on public.fimaac_entry_draft_lines (organization_id, company_id, entry_id);
alter table public.fimaac_journals enable row level security;
alter table public.fimaac_entry_drafts enable row level security;
alter table public.fimaac_entry_draft_lines enable row level security;
revoke all on public.fimaac_journals, public.fimaac_entry_drafts, public.fimaac_entry_draft_lines from public, anon, authenticated;
grant select on public.fimaac_journals, public.fimaac_entry_drafts, public.fimaac_entry_draft_lines to authenticated;
create policy journals_read_member on public.fimaac_journals for select to authenticated using (exists (select 1 from public.fimaac_memberships m where m.organization_id = fimaac_journals.organization_id and m.user_id = (select auth.uid())));
create policy drafts_read_member on public.fimaac_entry_drafts for select to authenticated using (exists (select 1 from public.fimaac_memberships m where m.organization_id = fimaac_entry_drafts.organization_id and m.user_id = (select auth.uid())));
create policy draft_lines_read_member on public.fimaac_entry_draft_lines for select to authenticated using (exists (select 1 from public.fimaac_memberships m where m.organization_id = fimaac_entry_draft_lines.organization_id and m.user_id = (select auth.uid())));
