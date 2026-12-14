-- Fonction préparatoire, sans droit d'exécution client avant ouverture contrôlée.
alter table public.fimaac_security_events drop constraint fimaac_security_events_event_type_check;
alter table public.fimaac_security_events add constraint fimaac_security_events_event_type_check
  check (event_type in ('organization_created', 'company_created', 'draft_created', 'journal_created'));

create function public.fimaac_create_journal(p_company_id uuid, p_code text, p_name text)
returns uuid language plpgsql security definer set search_path = pg_catalog as $$
declare v_user uuid := auth.uid(); v_org uuid; v_journal uuid; v_code text;
begin
  if v_user is null or not exists (
    select 1 from auth.users u where u.id = v_user and u.email_confirmed_at is not null
      and (u.banned_until is null or u.banned_until < now()) and not coalesce(u.is_anonymous, false)
  ) then raise exception 'Accès refusé' using errcode = '42501'; end if;
  select c.organization_id into v_org from public.fimaac_companies c
    join public.fimaac_memberships m on m.organization_id = c.organization_id
    where c.id = p_company_id and m.user_id = v_user and m.role in ('owner', 'admin');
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
