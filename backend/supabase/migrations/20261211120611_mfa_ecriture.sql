-- Défense supplémentaire avant toute ouverture future : contrôle MFA serveur.
-- Aucune fonction d’écriture n’est ouverte aux clients par cette migration.
create or replace function public.fimaac_create_organization(p_name text, p_country_code text)
returns uuid language plpgsql security definer set search_path = pg_catalog as $$
declare v_user uuid := auth.uid(); v_org uuid;
begin
  if not public.fimaac_mfa_satisfied() then raise exception 'Accès refusé' using errcode = '42501'; end if;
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

create or replace function public.fimaac_create_company(p_organization_id uuid, p_name text, p_country_code text, p_currency_code text)
returns uuid language plpgsql security definer set search_path = pg_catalog as $$
declare v_user uuid := auth.uid(); v_company uuid;
begin
  if not public.fimaac_mfa_satisfied() then raise exception 'Accès refusé' using errcode = '42501'; end if;
  if v_user is null or not exists (
    select 1 from auth.users u where u.id = v_user and u.email_confirmed_at is not null
      and (u.banned_until is null or u.banned_until < now()) and not coalesce(u.is_anonymous, false)
  ) then raise exception 'Accès refusé' using errcode = '42501'; end if;
  -- Une révocation ou modification de rôle attend la fin de la transaction.
  perform 1 from public.fimaac_memberships m where m.organization_id = p_organization_id
    and m.user_id = v_user and m.role in ('owner', 'admin') for share;
  if not found then raise exception 'Accès refusé' using errcode = '42501'; end if;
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

create or replace function public.fimaac_create_journal(p_company_id uuid, p_code text, p_name text)
returns uuid language plpgsql security definer set search_path = pg_catalog as $$
declare v_user uuid := auth.uid(); v_org uuid; v_journal uuid; v_code text;
begin
  if not public.fimaac_mfa_satisfied() then raise exception 'Accès refusé' using errcode = '42501'; end if;
  if v_user is null or not exists (
    select 1 from auth.users u where u.id = v_user and u.email_confirmed_at is not null
      and (u.banned_until is null or u.banned_until < now()) and not coalesce(u.is_anonymous, false)
  ) then raise exception 'Accès refusé' using errcode = '42501'; end if;
  select c.organization_id into v_org from public.fimaac_companies c
    join public.fimaac_memberships m on m.organization_id = c.organization_id
    where c.id = p_company_id and m.user_id = v_user and m.role in ('owner', 'admin')
    for share of m;
  if not found then raise exception 'Accès refusé' using errcode = '42501'; end if;
  v_code := upper(trim(p_code));
  if v_code is null or v_code !~ '^[A-Z0-9][A-Z0-9-]{0,19}$'
    or p_name is null or length(trim(p_name)) not between 1 and 200 then
    raise exception 'Données invalides' using errcode = '22023';
  end if;
  insert into public.fimaac_journals (organization_id, company_id, code, name)
    values (v_org, p_company_id, v_code, trim(p_name)) returning id into v_journal;
  insert into public.fimaac_security_events (organization_id, actor_id, event_type, subject_id)
    values (v_org, v_user, 'journal_created', v_journal);
  return v_journal;
end $$;
revoke all on function public.fimaac_create_journal(uuid, text, text) from public, anon, authenticated;

create or replace function public.fimaac_create_entry_draft(
  p_journal_id uuid, p_entry_date date, p_label text, p_lines jsonb
) returns uuid language plpgsql security definer set search_path = pg_catalog as $$
declare
  v_user uuid := auth.uid(); v_org uuid; v_company uuid; v_entry uuid; v_role text;
  v_line jsonb; v_number integer := 0; v_amount text; v_code text; v_direction text;
begin
  if not public.fimaac_mfa_satisfied() then raise exception 'Accès refusé' using errcode = '42501'; end if;
  if v_user is null or not exists (
    select 1 from auth.users u where u.id = v_user and u.email_confirmed_at is not null
      and (u.banned_until is null or u.banned_until < now()) and not coalesce(u.is_anonymous, false)
  ) then raise exception 'Accès refusé' using errcode = '42501'; end if;
  -- Verrouiller l'appartenance et, pour un comptable, l'attribution du dossier.
  -- Un retrait attend la fin de cette transaction ; toute requête ultérieure échoue.
  select j.organization_id, j.company_id, m.role into v_org, v_company, v_role
  from public.fimaac_journals j join public.fimaac_memberships m on m.organization_id = j.organization_id
  where j.id = p_journal_id and m.user_id = v_user and m.role in ('owner','admin','accountant')
  for share of m;
  if not found then raise exception 'Accès refusé' using errcode = '42501'; end if;
  if v_role = 'accountant' then
    perform 1 from public.fimaac_company_access a
      where a.organization_id = v_org and a.company_id = v_company and a.user_id = v_user
      for key share;
    if not found then raise exception 'Accès refusé' using errcode = '42501'; end if;
  end if;
  if p_entry_date is null or p_label is null or length(trim(p_label)) not between 1 and 500 then
    raise exception 'Données invalides' using errcode = '22023';
  end if;
  if p_lines is null or jsonb_typeof(p_lines) <> 'array' then
    raise exception 'Lignes invalides' using errcode = '22023';
  end if;
  if jsonb_array_length(p_lines) not between 1 and 100 then
    raise exception 'Nombre de lignes invalide' using errcode = '22023';
  end if;
  insert into public.fimaac_entry_drafts (organization_id, company_id, journal_id, entry_date, label, created_by)
  values (v_org, v_company, p_journal_id, p_entry_date, trim(p_label), v_user) returning id into v_entry;
  for v_line in select value from jsonb_array_elements(p_lines) loop
    v_number := v_number + 1;
    if jsonb_typeof(v_line) <> 'object' or jsonb_typeof(v_line->'account_code') is distinct from 'string'
       or jsonb_typeof(v_line->'direction') is distinct from 'string'
       or jsonb_typeof(v_line->'amount_minor') is distinct from 'string' then
      raise exception 'Ligne invalide' using errcode = '22023';
    end if;
    v_code := trim(v_line->>'account_code'); v_direction := v_line->>'direction'; v_amount := v_line->>'amount_minor';
    if length(v_code) not between 1 and 30 or v_direction not in ('debit','credit')
       or v_amount !~ '^[1-9][0-9]{0,18}$' then
      raise exception 'Ligne invalide' using errcode = '22023';
    end if;
    if v_amount::numeric > 9223372036854775807 then raise exception 'Montant invalide' using errcode = '22023'; end if;
    insert into public.fimaac_entry_draft_lines (organization_id, company_id, entry_id, line_number, account_code, direction, amount_minor)
    values (v_org, v_company, v_entry, v_number, v_code, v_direction, v_amount::bigint);
  end loop;
  insert into public.fimaac_security_events (organization_id, actor_id, event_type, subject_id)
    values (v_org, v_user, 'draft_created', v_entry);
  return v_entry;
end $$;
revoke all on function public.fimaac_create_entry_draft(uuid, date, text, jsonb) from public, anon, authenticated;

create or replace function public.fimaac_set_company_access(p_company_id uuid, p_user_id uuid, p_grant boolean)
returns boolean language plpgsql security definer set search_path = pg_catalog as $$
declare v_actor uuid := auth.uid(); v_org uuid; v_rows integer;
begin
  if not public.fimaac_mfa_satisfied() then raise exception 'Accès refusé' using errcode = '42501'; end if;
  if v_actor is null or not exists (
    select 1 from auth.users u where u.id = v_actor and u.email_confirmed_at is not null
      and (u.banned_until is null or u.banned_until < now()) and not coalesce(u.is_anonymous, false)
  ) then raise exception 'Accès refusé' using errcode = '42501'; end if;
  select c.organization_id into v_org from public.fimaac_companies c
    join public.fimaac_memberships m on m.organization_id = c.organization_id
    where c.id = p_company_id and m.user_id = v_actor and m.role in ('owner','admin')
    for share of m;
  if not found then raise exception 'Accès refusé' using errcode = '42501'; end if;
  if p_grant is null or p_user_id is null then raise exception 'Données invalides' using errcode = '22023'; end if;
  -- Owner/admin ont déjà accès à tous les dossiers : ne pas simuler leur révocation.
  perform 1 from public.fimaac_memberships m where m.organization_id = v_org
    and m.user_id = p_user_id and m.role in ('accountant','viewer') for share;
  if not found then raise exception 'Membre inéligible' using errcode = '22023'; end if;
  if p_grant then
    insert into public.fimaac_company_access (organization_id,company_id,user_id)
      values (v_org,p_company_id,p_user_id) on conflict do nothing;
  else
    delete from public.fimaac_company_access where organization_id=v_org and company_id=p_company_id and user_id=p_user_id;
  end if;
  get diagnostics v_rows = row_count;
  if v_rows > 0 then
    insert into public.fimaac_security_events(organization_id,actor_id,event_type,subject_id,target_user_id)
      values(v_org,v_actor,case when p_grant then 'company_access_granted' else 'company_access_revoked' end,p_company_id,p_user_id);
  end if;
  return v_rows > 0;
end $$;
revoke all on function public.fimaac_set_company_access(uuid, uuid, boolean) from public, anon, authenticated;

