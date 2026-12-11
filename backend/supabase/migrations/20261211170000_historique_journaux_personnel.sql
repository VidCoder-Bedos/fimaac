-- Réconciliation consultative limitée ; pas d'ouverture de l'API de création.
create index fimaac_journal_requests_recent_idx on public.fimaac_journal_requests(actor_id,created_at desc,request_id desc);
create function public.fimaac_recent_journal_requests()
returns table(request_id uuid,journal_id uuid,organization_id uuid,company_id uuid,code text,name text,created_at timestamptz)
language sql stable security definer set search_path=pg_catalog as $$
 select r.request_id,j.id,j.organization_id,j.company_id,j.code,j.name,r.created_at
 from public.fimaac_journal_requests r
 join public.fimaac_journals j on j.id=r.journal_id
 join public.fimaac_memberships m on m.organization_id=j.organization_id and m.user_id=(select auth.uid())
 where r.actor_id=(select auth.uid()) and public.fimaac_active_account() and public.fimaac_mfa_satisfied()
   and m.role in ('owner','admin') and r.created_at > now()-interval '24 hours'
 order by r.created_at desc,r.request_id desc limit 25;
$$;
revoke all on function public.fimaac_recent_journal_requests() from public,anon,authenticated;
