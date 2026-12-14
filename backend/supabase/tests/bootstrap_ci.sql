-- Environnement de test uniquement : substituts minimaux des schémas Supabase.
-- Ne jamais exécuter sur un projet Supabase.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin;
create schema auth;
create table auth.users (
  id uuid primary key,
  email text,
  email_confirmed_at timestamptz,
  banned_until timestamptz,
  is_anonymous boolean not null default false
);
create table auth.mfa_factors (id uuid primary key, user_id uuid not null references auth.users(id), factor_type text not null, status text not null, created_at timestamptz not null, updated_at timestamptz not null);
create function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb)
$$;
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant usage on schema auth to authenticated, anon;
grant execute on function auth.uid() to authenticated, anon;
grant execute on function auth.jwt() to authenticated, anon;
create schema storage;
create table storage.buckets (
  id text primary key,
  name text not null,
  public boolean not null default false,
  file_size_limit bigint
);
create table storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text not null references storage.buckets(id),
  name text not null,
  version text,
  metadata jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique(bucket_id, name)
);
alter table storage.objects enable row level security;
grant usage on schema storage to authenticated, anon;
-- Supabase Storage accorde l'accès SQL aux rôles API ; la RLS doit fermer
-- les opérations, et non une absence artificielle de privilèges du substitut.
grant select, insert, update, delete on storage.objects to authenticated, anon;
-- Substitut limité aux tests SQL du helper Storage ; le service HTTP n'est pas reproduit.
create function storage.operation() returns text language sql stable as $$
  select current_setting('storage.operation', true)
$$;
create function storage.allow_only_operation(expected_operation text) returns boolean language sql stable as $$
  select coalesce(nullif(regexp_replace(storage.operation(), '^storage\.', ''), '') = nullif(regexp_replace(expected_operation, '^storage\.', ''), ''), false)
$$;
