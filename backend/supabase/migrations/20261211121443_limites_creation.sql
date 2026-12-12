-- Limites provisoires par utilisateur confirmé, par fenêtre glissante d'une heure.
-- Elles ne remplacent ni les limites réseau, ni la protection des inscriptions.
create index fimaac_security_events_actor_type_time_idx on public.fimaac_security_events (actor_id, event_type, created_at);
create function public.fimaac_limit_creation(p_actor uuid, p_event text)
returns void language plpgsql security definer set search_path = pg_catalog as $$
declare v_max integer;
begin
  if p_actor is null or p_actor is distinct from (select auth.uid()) then raise exception 'Accès refusé' using errcode = '42501'; end if;
  v_max := case p_event when 'organization_created' then 5 when 'company_created' then 30 else null end;
  if v_max is null then raise exception 'Opération invalide' using errcode = '22023'; end if;
  -- Les requêtes concurrentes pour le même acteur attendent le commit précédent.
  perform pg_advisory_xact_lock(hashtextextended('fimaac:creation:' || p_actor::text || ':' || p_event, 0));
  if (select count(*) from public.fimaac_security_events e where e.actor_id = p_actor and e.event_type = p_event and e.created_at > clock_timestamp() - interval '1 hour') >= v_max then
    raise exception 'Limite de création atteinte, réessayez plus tard' using errcode = 'P0001';
  end if;
end $$;
revoke all on function public.fimaac_limit_creation(uuid, text) from public, anon, authenticated;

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
  perform public.fimaac_limit_creation(v_user, 'organization_created');
  insert into public.fimaac_organizations (name, country_code) values (trim(p_name), p_country_code) returning id into v_org;
  insert into public.fimaac_memberships (organization_id, user_id, role) values (v_org, v_user, 'owner');
  insert into public.fimaac_security_events (organization_id, actor_id, event_type, subject_id, created_at) values (v_org, v_user, 'organization_created', v_org, clock_timestamp());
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
  perform public.fimaac_limit_creation(v_user, 'company_created');
  insert into public.fimaac_companies (organization_id, name, country_code, currency_code)
    values (p_organization_id, trim(p_name), p_country_code, p_currency_code) returning id into v_company;
  insert into public.fimaac_security_events (organization_id, actor_id, event_type, subject_id, created_at)
    values (p_organization_id, v_user, 'company_created', v_company, clock_timestamp());
  return v_company;
end $$;
revoke all on function public.fimaac_create_company(uuid, text, text, text) from public, anon, authenticated;
