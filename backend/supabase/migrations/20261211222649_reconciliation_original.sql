-- Réconciliation d'une demande d'original connue, sans octets ni accès Storage.
-- Aucun droit client n'est ouvert par cette migration.
create function public.fimaac_original_request_status(p_request_id uuid)
returns table(request_id uuid,company_id uuid,original_name text,size_bytes bigint,state text,expires_at timestamptz,document_id uuid,created_at timestamptz)
language sql stable security definer set search_path=pg_catalog as $$
 select r.request_id,r.company_id,r.original_name,r.size_bytes,
   case when r.state='completed' and v.document_id is null then 'incoherent'
        when r.state='pending' and r.expires_at<=now() then 'expired'
        else r.state end,
   r.expires_at,case when r.state='completed' then v.document_id else null end,r.created_at
 from public.fimaac_original_reservations r
 join public.fimaac_memberships m on m.organization_id=r.organization_id and m.user_id=(select auth.uid())
 left join public.fimaac_original_verifications v on v.actor_id=r.actor_id and v.request_id=r.request_id
 where r.actor_id=(select auth.uid()) and r.request_id=p_request_id
   and public.fimaac_active_account() and public.fimaac_mfa_satisfied()
   and (m.role in ('owner','admin') or (m.role='accountant' and exists(
     select 1 from public.fimaac_company_access a where a.organization_id=r.organization_id
       and a.company_id=r.company_id and a.user_id=r.actor_id)));
$$;
revoke all on function public.fimaac_original_request_status(uuid) from public,anon,authenticated;
