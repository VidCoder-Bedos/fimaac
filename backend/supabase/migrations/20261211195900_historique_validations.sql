-- Réconciliation personnelle limitée, sans ouverture des écritures aux clients.
create index fimaac_posted_entries_recent_actor_idx on public.fimaac_posted_entries(approved_by,approved_at desc,request_id desc);
create function public.fimaac_recent_posting_requests()
returns table(request_id uuid,entry_id uuid,company_id uuid,draft_id uuid,period_id uuid,entry_date date,entry_number text,approved_at timestamptz)
language sql stable security definer set search_path=pg_catalog as $$
 select e.request_id,e.id,e.company_id,e.draft_id,e.period_id,e.entry_date,e.entry_number::text,e.approved_at
 from public.fimaac_posted_entries e
 join public.fimaac_memberships m on m.organization_id=e.organization_id and m.user_id=(select auth.uid())
 where e.approved_by=(select auth.uid()) and e.draft_id is not null and e.reversal_of is null and e.sealed and e.approved_at>now()-interval '24 hours'
   and public.fimaac_active_account() and public.fimaac_mfa_satisfied()
   and (m.role in ('owner','admin') or (m.role='accountant' and exists (
     select 1 from public.fimaac_company_access a where a.organization_id=e.organization_id and a.company_id=e.company_id and a.user_id=m.user_id)))
 order by e.approved_at desc,e.request_id desc limit 25;
$$;
revoke all on function public.fimaac_recent_posting_requests() from public,anon,authenticated;
