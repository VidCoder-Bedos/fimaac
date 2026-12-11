-- Lecture préalable réservée au service de finalisation de confiance.
-- Le service vérifie le jeton et son AAL ; la finalisation recontrôle les droits.
create function public.fimaac_prepare_original_verification(p_actor uuid,p_request_id uuid,p_aal text)
returns table(actor_id uuid,request_id uuid,object_key text,size_bytes bigint,expires_at timestamptz,state text)
language sql stable security definer set search_path=pg_catalog as $$
 select r.actor_id,r.request_id,r.object_key,r.size_bytes,r.expires_at,r.state
 from public.fimaac_original_reservations r
 join auth.users u on u.id=r.actor_id
 join public.fimaac_memberships m on m.organization_id=r.organization_id and m.user_id=r.actor_id
 where r.actor_id=p_actor and r.request_id=p_request_id and p_aal in ('aal1','aal2')
 and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<now()) and not coalesce(u.is_anonymous,false)
 and (not exists(select 1 from auth.mfa_factors f where f.user_id=u.id and f.status='verified') or p_aal='aal2')
 and (m.role in ('owner','admin') or (m.role='accountant' and exists(select 1 from public.fimaac_company_access a
   where a.organization_id=r.organization_id and a.company_id=r.company_id and a.user_id=r.actor_id)))
 and (r.state='completed' or (r.state='pending' and r.expires_at>now()));
$$;
revoke all on function public.fimaac_prepare_original_verification(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.fimaac_prepare_original_verification(uuid,uuid,text) to service_role;
