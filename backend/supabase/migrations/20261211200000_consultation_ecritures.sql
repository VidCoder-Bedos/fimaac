-- Lecture préparatoire bornée, jamais accordée aux rôles clients par défaut.
-- Les listes peuvent changer entre pages ; elles ne sont pas une sauvegarde.
create index fimaac_posted_entries_company_date_idx on public.fimaac_posted_entries(company_id,entry_date desc,id desc) where sealed;

create function public.fimaac_list_posted_entries(p_company uuid,p_after_date date default null,p_after_id uuid default null,p_limit integer default 25)
returns table(id uuid,journal_id uuid,period_id uuid,entry_date date,entry_number text,label text,reversal_of uuid)
language plpgsql stable security definer set search_path=pg_catalog as $$
begin
 if p_company is null or p_limit is null or p_limit not between 1 and 51 or (p_after_date is null)<>(p_after_id is null) then raise exception 'Paramètres invalides' using errcode='22023'; end if;
 if not public.fimaac_active_account() or not public.fimaac_mfa_satisfied() or not exists(
   select 1 from public.fimaac_companies c join public.fimaac_memberships m on m.organization_id=c.organization_id
   where c.id=p_company and m.user_id=auth.uid() and (m.role in ('owner','admin') or (m.role='accountant' and exists(
    select 1 from public.fimaac_company_access a where a.organization_id=m.organization_id and a.company_id=c.id and a.user_id=m.user_id)))) then raise exception 'Accès refusé' using errcode='42501'; end if;
 return query select e.id,e.journal_id,e.period_id,e.entry_date,e.entry_number::text,e.label,e.reversal_of from public.fimaac_posted_entries e
 where e.company_id=p_company and e.sealed and (p_after_date is null or (e.entry_date,e.id)<(p_after_date,p_after_id))
 order by e.entry_date desc,e.id desc limit p_limit;
end $$;
revoke all on function public.fimaac_list_posted_entries(uuid,date,uuid,integer) from public,anon,authenticated;

create function public.fimaac_posted_entry_detail(p_company uuid,p_entry uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare e public.fimaac_posted_entries%rowtype; n bigint; deb numeric; cred numeric;
begin
 if p_company is null or p_entry is null or not public.fimaac_active_account() or not public.fimaac_mfa_satisfied() or not exists(
   select 1 from public.fimaac_companies c join public.fimaac_memberships m on m.organization_id=c.organization_id
   where c.id=p_company and m.user_id=auth.uid() and (m.role in ('owner','admin') or (m.role='accountant' and exists(
    select 1 from public.fimaac_company_access a where a.organization_id=m.organization_id and a.company_id=c.id and a.user_id=m.user_id)))) then raise exception 'Accès refusé' using errcode='42501'; end if;
 select * into e from public.fimaac_posted_entries where id=p_entry and company_id=p_company and sealed;
 if not found then raise exception 'Accès refusé' using errcode='42501'; end if;
 select count(*),coalesce(sum(l.amount_minor) filter(where l.direction='debit'),0),coalesce(sum(l.amount_minor) filter(where l.direction='credit'),0)
 into n,deb,cred from public.fimaac_posted_lines l where l.entry_id=e.id;
 if n<2 or n>100 or deb<=0 or deb<>cred then raise exception 'Écriture incohérente' using errcode='23514'; end if;
 return jsonb_build_object('id',e.id,'company_id',e.company_id,'journal_id',e.journal_id,'period_id',e.period_id,'entry_date',e.entry_date,
   'entry_number',e.entry_number::text,'label',e.label,'reversal_of',e.reversal_of,'reversal_reason',e.reversal_reason,
   'reversed_by',(select r.id from public.fimaac_posted_entries r where r.reversal_of=e.id and r.sealed),
   'line_count',n,'debit_minor',deb::text,'credit_minor',cred::text,
   'lines',(select jsonb_agg(jsonb_build_object('id',l.id,'number',l.line_number,'account_code',l.account_code,'account_label',l.account_label,
    'direction',l.direction,'amount_minor',l.amount_minor::text) order by l.line_number) from public.fimaac_posted_lines l where l.entry_id=e.id));
end $$;
revoke all on function public.fimaac_posted_entry_detail(uuid,uuid) from public,anon,authenticated;
