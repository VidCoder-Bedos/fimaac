-- Réconciliation après une réponse perdue ; ne crée ni ne modifie de dossier.
-- API fermée jusqu'à validation HTTP du parcours de compte.
create function public.fimaac_recent_creation_requests()
returns table(request_id uuid, request_kind text, organization_id uuid, organization_name text, company_id uuid, company_name text, created_at timestamptz)
language sql stable security definer set search_path=pg_catalog as $$
 select r.request_id,r.request_kind,r.organization_id,o.name,r.company_id,c.name,r.created_at
 from public.fimaac_creation_requests r
 join public.fimaac_organizations o on o.id=r.organization_id
 join public.fimaac_memberships m on m.organization_id=r.organization_id and m.user_id=(select auth.uid())
 left join public.fimaac_companies c on c.id=r.company_id and c.organization_id=r.organization_id
 where r.actor_id=(select auth.uid())
   and public.fimaac_active_account() and public.fimaac_mfa_satisfied()
   and r.created_at > now()-interval '24 hours'
   and (r.request_kind='organization' or (c.id is not null and
     (m.role in ('owner','admin') or exists(select 1 from public.fimaac_company_access a
       where a.organization_id=r.organization_id and a.company_id=r.company_id and a.user_id=m.user_id))))
 order by r.created_at desc,r.request_id desc limit 25;
$$;
revoke all on function public.fimaac_recent_creation_requests() from public,anon,authenticated;
