-- Consultation préparatoire uniquement : droits clients révoqués.
-- Aucune fiscalité, solde d'ouverture ou validation automatique n'est calculé.
create function public.fimaac_trial_balance(p_company uuid,p_from date,p_to date)
returns table(account_code text,debit_minor text,credit_minor text,net_debit_minor text)
language plpgsql stable security definer set search_path=pg_catalog as $$
declare accounts bigint;
begin
 if p_company is null or p_from is null or p_to is null or p_from>p_to or p_from<'1900-01-01' or p_to>'9999-12-31' then raise exception 'Période invalide' using errcode='22023'; end if;
 if not public.fimaac_active_account() or not public.fimaac_mfa_satisfied() or not exists(
   select 1 from public.fimaac_companies c join public.fimaac_memberships m on m.organization_id=c.organization_id
   where c.id=p_company and m.user_id=auth.uid() and (m.role in ('owner','admin') or (m.role='accountant' and exists(
     select 1 from public.fimaac_company_access a where a.organization_id=m.organization_id and a.company_id=c.id and a.user_id=m.user_id))))
 then raise exception 'Accès refusé' using errcode='42501'; end if;
 select count(distinct l.account_code) into accounts from public.fimaac_posted_entries e
 join public.fimaac_posted_lines l on l.organization_id=e.organization_id and l.company_id=e.company_id and l.entry_id=e.id
 where e.company_id=p_company and e.sealed and e.entry_date between p_from and p_to;
 if accounts>1000 then raise exception 'Balance trop volumineuse' using errcode='54000'; end if;
 return query select l.account_code,
  coalesce(sum(l.amount_minor) filter(where l.direction='debit'),0)::text,
  coalesce(sum(l.amount_minor) filter(where l.direction='credit'),0)::text,
  (coalesce(sum(l.amount_minor) filter(where l.direction='debit'),0)-coalesce(sum(l.amount_minor) filter(where l.direction='credit'),0))::text
 from public.fimaac_posted_entries e
 join public.fimaac_posted_lines l on l.organization_id=e.organization_id and l.company_id=e.company_id and l.entry_id=e.id
 where e.company_id=p_company and e.sealed and e.entry_date between p_from and p_to
 group by l.account_code order by l.account_code collate "C";
end $$;
revoke all on function public.fimaac_trial_balance(uuid,date,date) from public,anon,authenticated;
