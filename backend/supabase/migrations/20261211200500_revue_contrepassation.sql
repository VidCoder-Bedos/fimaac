-- Fonctions préparatoires fermées. Ne démontrent ni conformité fiscale ni action humaine.
create function public.fimaac_open_periods_for_date(p_company uuid,p_date date)
returns table(id uuid,starts_on date,ends_on date)
language plpgsql stable security definer set search_path=pg_catalog as $$
begin
 if p_date is null or p_date<'1900-01-01' or p_date>'9999-12-31' then raise exception 'Date invalide' using errcode='22023'; end if;
 if p_company is null or not public.fimaac_active_account() or not public.fimaac_mfa_satisfied() or not exists(
   select 1 from public.fimaac_companies c join public.fimaac_memberships m on m.organization_id=c.organization_id
   where c.id=p_company and m.user_id=auth.uid() and (m.role in ('owner','admin') or (m.role='accountant' and exists(
    select 1 from public.fimaac_company_access a where a.organization_id=m.organization_id and a.company_id=c.id and a.user_id=m.user_id)))) then raise exception 'Accès refusé' using errcode='42501'; end if;
 return query select p.id,p.starts_on,p.ends_on from public.fimaac_periods p where p.company_id=p_company and p.state='open' and p_date between p.starts_on and p.ends_on order by p.starts_on,p.id limit 2;
end $$;
revoke all on function public.fimaac_open_periods_for_date(uuid,date) from public,anon,authenticated;

create function public.fimaac_recent_reversal_requests()
returns table(request_id uuid,entry_id uuid,company_id uuid,source_id uuid,period_id uuid,entry_date date,entry_number text,approved_at timestamptz)
language sql stable security definer set search_path=pg_catalog as $$
 select e.request_id,e.id,e.company_id,e.reversal_of,e.period_id,e.entry_date,e.entry_number::text,e.approved_at
 from public.fimaac_posted_entries e
 join public.fimaac_memberships m on m.organization_id=e.organization_id and m.user_id=(select auth.uid())
 where e.approved_by=(select auth.uid()) and e.reversal_of is not null and e.sealed and e.approved_at>now()-interval '24 hours'
   and public.fimaac_active_account() and public.fimaac_mfa_satisfied()
   and (m.role in ('owner','admin') or (m.role='accountant' and exists (
    select 1 from public.fimaac_company_access a where a.organization_id=e.organization_id and a.company_id=e.company_id and a.user_id=m.user_id)))
 order by e.approved_at desc,e.request_id desc limit 25;
$$;
revoke all on function public.fimaac_recent_reversal_requests() from public,anon,authenticated;
