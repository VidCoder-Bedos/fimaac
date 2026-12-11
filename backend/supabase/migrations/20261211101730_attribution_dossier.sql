-- Attribution réservée aux administrateurs confirmés ; API verrouillée pour l'instant.
alter table public.fimaac_security_events add column target_user_id uuid references auth.users(id) on delete restrict;
alter table public.fimaac_security_events drop constraint fimaac_security_events_event_type_check;
alter table public.fimaac_security_events add constraint fimaac_security_events_event_type_check
  check (event_type in ('organization_created','company_created','draft_created','journal_created','company_access_granted','company_access_revoked'));
alter table public.fimaac_security_events add constraint fimaac_security_events_target_check
  check ((event_type in ('company_access_granted','company_access_revoked')) = (target_user_id is not null));

create function public.fimaac_set_company_access(p_company_id uuid, p_user_id uuid, p_grant boolean)
returns boolean language plpgsql security definer set search_path = pg_catalog as $$
declare v_actor uuid := auth.uid(); v_org uuid; v_rows integer;
begin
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
