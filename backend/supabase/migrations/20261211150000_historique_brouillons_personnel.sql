-- Réconciliation personnelle consultative ; n'ouvre pas la création de brouillons.
create index fimaac_draft_requests_recent_idx on public.fimaac_draft_requests(actor_id,created_at desc,request_id desc);
create function public.fimaac_recent_draft_requests()
returns table(request_id uuid,draft_id uuid,organization_id uuid,company_id uuid,journal_id uuid,created_at timestamptz)
language sql stable security definer set search_path=pg_catalog as $$
 select r.request_id,d.id,d.organization_id,d.company_id,d.journal_id,r.created_at
 from public.fimaac_draft_requests r
 join public.fimaac_entry_drafts d on d.id=r.draft_id
 join public.fimaac_memberships m on m.organization_id=d.organization_id and m.user_id=(select auth.uid())
 where r.actor_id=(select auth.uid()) and public.fimaac_active_account() and public.fimaac_mfa_satisfied()
   and r.created_at > now()-interval '24 hours'
   and m.role in ('owner','admin','accountant')
   and (m.role in ('owner','admin') or exists(select 1 from public.fimaac_company_access a
     where a.organization_id=d.organization_id and a.company_id=d.company_id and a.user_id=m.user_id))
 order by r.created_at desc,r.request_id desc limit 25;
$$;
revoke all on function public.fimaac_recent_draft_requests() from public,anon,authenticated;
