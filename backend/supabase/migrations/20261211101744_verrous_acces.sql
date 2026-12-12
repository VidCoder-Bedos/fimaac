-- Empêche la révocation de dépasser une opération déjà autorisée.
create or replace function public.fimaac_create_entry_draft(
  p_journal_id uuid, p_entry_date date, p_label text, p_lines jsonb
) returns uuid language plpgsql security definer set search_path = pg_catalog as $$
declare
  v_user uuid := auth.uid(); v_org uuid; v_company uuid; v_entry uuid; v_role text;
  v_line jsonb; v_number integer := 0; v_amount text; v_code text; v_direction text;
begin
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
