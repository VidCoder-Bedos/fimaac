-- Contrôle préparatoire uniquement : aucune politique Storage, aucun téléchargement ouvert.
-- Ne pas rendre cette fonction accessible au navigateur avant les tests HTTP et l'audit.
create function public.fimaac_can_read_original(p_bucket text, p_key text)
returns boolean language sql stable security definer set search_path = pg_catalog as $$
  select coalesce(
    p_bucket = 'fimaac-originals' and p_key is not null and length(p_key) between 1 and 1024
    and (select auth.uid()) is not null
    and public.fimaac_mfa_satisfied()
    and exists (
      select 1 from auth.users u
      where u.id = (select auth.uid()) and u.email_confirmed_at is not null
        and (u.banned_until is null or u.banned_until < now()) and not coalesce(u.is_anonymous, false)
    )
    and exists (
      select 1 from public.fimaac_documents d
      join public.fimaac_memberships m on m.organization_id = d.organization_id and m.user_id = (select auth.uid())
      where d.storage_key = p_key
        and (m.role in ('owner', 'admin') or exists (
          select 1 from public.fimaac_company_access a
          where a.organization_id = d.organization_id and a.company_id = d.company_id and a.user_id = m.user_id
        ))
    ), false);
$$;
revoke all on function public.fimaac_can_read_original(text,text) from public, anon, authenticated;
