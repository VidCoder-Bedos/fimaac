-- Initialisation sans ouverture d'API de téléversement : aucune politique Storage.
insert into storage.buckets (id, name, public, file_size_limit)
values ('fimaac-originals', 'fimaac-originals', false, 52428800);

create table public.fimaac_documents (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null,
 company_id uuid not null,
 original_name text not null check (length(trim(original_name)) between 1 and 255),
 storage_key text not null unique check (length(storage_key) between 1 and 1024),
 declared_content_type text not null check (length(trim(declared_content_type)) between 1 and 255),
 size_bytes bigint not null check (size_bytes between 1 and 52428800),
 uploaded_by uuid not null references auth.users(id) on delete restrict,
 created_at timestamptz not null default now(),
 foreign key (organization_id, company_id) references public.fimaac_companies (organization_id, id) on delete restrict,
 unique (organization_id, company_id, id)
);
create index fimaac_documents_company_idx on public.fimaac_documents (organization_id, company_id, created_at);
alter table public.fimaac_documents enable row level security;
revoke all on public.fimaac_documents from public, anon, authenticated;
grant select on public.fimaac_documents to authenticated;
create policy documents_read_member on public.fimaac_documents for select to authenticated using (
  exists (select 1 from public.fimaac_memberships m where m.organization_id = fimaac_documents.organization_id and m.user_id = (select auth.uid()))
);
