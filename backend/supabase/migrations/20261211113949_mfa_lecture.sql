-- Une identité avec un facteur vérifié doit fournir un jeton AAL2 pour lire.
-- Cette protection n'impose pas le MFA aux comptes qui n'ont aucun facteur.
create function public.fimaac_mfa_satisfied()
returns boolean language sql stable security definer set search_path = pg_catalog as $$
  select (select auth.uid()) is not null and (
    not exists (select 1 from auth.mfa_factors f where f.user_id = (select auth.uid()) and f.status = 'verified')
    or coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'
  );
$$;
revoke all on function public.fimaac_mfa_satisfied() from public, anon, authenticated;
grant execute on function public.fimaac_mfa_satisfied() to authenticated;

-- Policies restrictives : elles complètent les politiques d'organisation et dossier,
-- et ne donnent jamais d'accès supplémentaire par elles-mêmes.
create policy require_mfa_read on public.fimaac_organizations as restrictive for select to authenticated using ((select public.fimaac_mfa_satisfied()));
create policy require_mfa_read on public.fimaac_memberships as restrictive for select to authenticated using ((select public.fimaac_mfa_satisfied()));
create policy require_mfa_read on public.fimaac_companies as restrictive for select to authenticated using ((select public.fimaac_mfa_satisfied()));
create policy require_mfa_read on public.fimaac_company_access as restrictive for select to authenticated using ((select public.fimaac_mfa_satisfied()));
create policy require_mfa_read on public.fimaac_journals as restrictive for select to authenticated using ((select public.fimaac_mfa_satisfied()));
create policy require_mfa_read on public.fimaac_entry_drafts as restrictive for select to authenticated using ((select public.fimaac_mfa_satisfied()));
create policy require_mfa_read on public.fimaac_entry_draft_lines as restrictive for select to authenticated using ((select public.fimaac_mfa_satisfied()));
create policy require_mfa_read on public.fimaac_documents as restrictive for select to authenticated using ((select public.fimaac_mfa_satisfied()));
