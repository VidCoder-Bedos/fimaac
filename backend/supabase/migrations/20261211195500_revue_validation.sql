-- Revue atomique d'un brouillon et recherche de sa période ouverte.
-- Fonctions fermées aux clients ; aucun parcours HTTP n'est activé.
-- La revue est consultative, elle ne vérifie ni fiscalité ni pièces.
create function public.fimaac_preview_posting(p_company uuid,p_draft uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare d public.fimaac_entry_drafts%rowtype; n bigint; deb numeric; cred numeric; result jsonb;
begin
 if p_company is null or p_draft is null or not public.fimaac_active_account() or not public.fimaac_mfa_satisfied() or not exists(
   select 1 from public.fimaac_companies c join public.fimaac_memberships m on m.organization_id=c.organization_id
   where c.id=p_company and m.user_id=auth.uid() and (m.role in ('owner','admin') or (m.role='accountant' and exists(
    select 1 from public.fimaac_company_access a where a.organization_id=m.organization_id and a.company_id=c.id and a.user_id=m.user_id)))) then
   raise exception 'Accès refusé' using errcode='42501'; end if;
 select * into d from public.fimaac_entry_drafts where id=p_draft and company_id=p_company;
 if not found then raise exception 'Accès refusé' using errcode='42501'; end if;
 select count(*),coalesce(sum(l.amount_minor) filter(where l.direction='debit'),0),coalesce(sum(l.amount_minor) filter(where l.direction='credit'),0)
 into n,deb,cred from public.fimaac_entry_draft_lines l where l.entry_id=d.id;
 if n>100 then raise exception 'Revue trop volumineuse' using errcode='54000'; end if;
 select jsonb_build_object('company_id',d.company_id,'draft_id',d.id,'journal_id',d.journal_id,'entry_date',d.entry_date,'label',d.label,
   'digest',public.fimaac_draft_digest(d.id),'line_count',n,'debit_minor',deb::text,'credit_minor',cred::text,'balanced',(n>=2 and deb>0 and deb=cred),
   'lines',coalesce((select jsonb_agg(jsonb_build_object('id',l.id,'number',l.line_number,'account_code',l.account_code,
    'account_label',a.label,'account_active',coalesce(a.active,false),'direction',l.direction,'amount_minor',l.amount_minor::text) order by l.line_number)
    from public.fimaac_entry_draft_lines l left join public.fimaac_chart_accounts a
      on a.organization_id=l.organization_id and a.company_id=l.company_id and a.code=l.account_code where l.entry_id=d.id),'[]'::jsonb)) into result;
 return result;
end $$;
revoke all on function public.fimaac_preview_posting(uuid,uuid) from public,anon,authenticated;

create function public.fimaac_open_periods_for_draft(p_company uuid,p_draft uuid)
returns table(id uuid,starts_on date,ends_on date)
language plpgsql stable security definer set search_path=pg_catalog as $$
declare d date;
begin
 if p_company is null or p_draft is null or not public.fimaac_active_account() or not public.fimaac_mfa_satisfied() or not exists(
   select 1 from public.fimaac_companies c join public.fimaac_memberships m on m.organization_id=c.organization_id
   where c.id=p_company and m.user_id=auth.uid() and (m.role in ('owner','admin') or (m.role='accountant' and exists(
    select 1 from public.fimaac_company_access a where a.organization_id=m.organization_id and a.company_id=c.id and a.user_id=m.user_id)))) then
   raise exception 'Accès refusé' using errcode='42501'; end if;
 select ed.entry_date into d from public.fimaac_entry_drafts ed where ed.id=p_draft and ed.company_id=p_company;
 if not found then raise exception 'Accès refusé' using errcode='42501'; end if;
 -- Une seule période est attendue ; deux résultats signalent une incohérence.
 return query select p.id,p.starts_on,p.ends_on from public.fimaac_periods p
 where p.company_id=p_company and p.state='open' and d between p.starts_on and p.ends_on order by p.starts_on,p.id limit 2;
end $$;
revoke all on function public.fimaac_open_periods_for_draft(uuid,uuid) from public,anon,authenticated;
