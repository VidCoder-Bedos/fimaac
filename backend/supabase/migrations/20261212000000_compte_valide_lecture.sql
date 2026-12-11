-- Contrôle le statut actuel en base, pas seulement les affirmations d'un JWT.
-- Ne révoque pas un transfert déjà autorisé ni une requête déjà en cours.
create function public.fimaac_active_account()
returns boolean language sql stable security definer set search_path = pg_catalog as $$
  select exists (
    select 1 from auth.users u where u.id = (select auth.uid())
      and u.email_confirmed_at is not null
      and (u.banned_until is null or u.banned_until < now())
      and not coalesce(u.is_anonymous, false)
  );
$$;
revoke all on function public.fimaac_active_account() from public, anon, authenticated;
grant execute on function public.fimaac_active_account() to authenticated;

-- Restrictives, ces règles ne confèrent aucun accès ; elles complètent MFA et RLS dossier.
create policy require_active_account on public.fimaac_organizations as restrictive for select to authenticated using ((select public.fimaac_active_account()));
create policy require_active_account on public.fimaac_memberships as restrictive for select to authenticated using ((select public.fimaac_active_account()));
create policy require_active_account on public.fimaac_companies as restrictive for select to authenticated using ((select public.fimaac_active_account()));
create policy require_active_account on public.fimaac_company_access as restrictive for select to authenticated using ((select public.fimaac_active_account()));
create policy require_active_account on public.fimaac_journals as restrictive for select to authenticated using ((select public.fimaac_active_account()));
create policy require_active_account on public.fimaac_entry_drafts as restrictive for select to authenticated using ((select public.fimaac_active_account()));
create policy require_active_account on public.fimaac_entry_draft_lines as restrictive for select to authenticated using ((select public.fimaac_active_account()));
create policy require_active_account on public.fimaac_documents as restrictive for select to authenticated using ((select public.fimaac_active_account()));
