-- Préparation expérimentale fermée : corriger par une écriture inverse distincte.
-- Aucune automatisation, consultation, ni approbation humaine n'est raccordée.
alter table public.fimaac_posted_entries alter column draft_id drop not null;
alter table public.fimaac_posted_entries add column reversal_of uuid unique;
alter table public.fimaac_posted_entries add column reversal_reason text;
alter table public.fimaac_posted_entries add constraint fimaac_posted_reversal_fk
 foreign key(organization_id,company_id,reversal_of) references public.fimaac_posted_entries(organization_id,company_id,id) on delete restrict;
alter table public.fimaac_posted_entries add constraint fimaac_posted_entry_kind_check check (
 (draft_id is not null and reversal_of is null and reversal_reason is null) or
 (draft_id is null and reversal_of is not null and reversal_of<>id and reversal_reason is not null and length(trim(reversal_reason)) between 1 and 500)
);

-- L'appelant doit recontrôler les lignes et obtenir une validation humaine explicite.
-- Le booléen n'est pas une preuve que l'action vient d'un humain.
create function public.fimaac_reverse_entry(p_entry uuid,p_period uuid,p_date date,p_reason text,p_request uuid,p_consent boolean)
returns uuid language plpgsql security definer set search_path=pg_catalog as $$
declare source public.fimaac_posted_entries%rowtype; existing public.fimaac_posted_entries%rowtype;
 period public.fimaac_periods%rowtype; org uuid; n bigint; deb numeric; cred numeric; num bigint; result uuid;
begin
 if p_entry is null or p_period is null or p_date is null or p_reason is null or length(trim(p_reason)) not between 1 and 500 or p_request is null or p_consent is distinct from true then
   raise exception 'Validation explicite requise' using errcode='22023'; end if;
 select * into source from public.fimaac_posted_entries where id=p_entry;
 if not found then raise exception 'Accès refusé' using errcode='42501'; end if;
 org:=public.fimaac_lock_accounting_access(source.company_id,false);
 -- Même espace d'idempotence que la comptabilisation des brouillons.
 perform pg_advisory_xact_lock(hashtextextended('fimaac:posting:'||auth.uid()::text||':'||p_request::text,0));
 select * into source from public.fimaac_posted_entries where id=p_entry for update;
 select * into existing from public.fimaac_posted_entries p where p.approved_by=auth.uid() and p.request_id=p_request;
 if found then
   if existing.sealed is not true or existing.reversal_of is distinct from p_entry or existing.period_id is distinct from p_period or existing.entry_date is distinct from p_date or existing.reversal_reason is distinct from trim(p_reason) then
     raise exception 'Identifiant déjà utilisé' using errcode='22023'; end if;
   return existing.id;
 end if;
 if source.sealed is not true or p_date<source.entry_date then raise exception 'Écriture source ou date invalide' using errcode='22023'; end if;
 if source.reversal_of is not null then raise exception 'Contrepassation de contrepassation indisponible' using errcode='22023'; end if;
 if exists(select 1 from public.fimaac_posted_entries p where p.reversal_of=p_entry) then raise exception 'Écriture déjà contrepassée' using errcode='22023'; end if;
 select * into period from public.fimaac_periods p where p.id=p_period and p.organization_id=org and p.company_id=source.company_id for share;
 if not found or period.state<>'open' or p_date not between period.starts_on and period.ends_on then raise exception 'Période indisponible' using errcode='22023'; end if;
 -- Refuse toute divergence entre brouillon approuvé et copie comptable. Ceci ne
 -- prouve pas la validité fiscale ni l'existence des pièces justificatives.
 if source.draft_id is null or public.fimaac_draft_digest(source.draft_id) is distinct from source.draft_digest
   or exists((select l.line_number,l.account_code,l.direction,l.amount_minor from public.fimaac_posted_lines l where l.entry_id=p_entry)
       except (select l.line_number,l.account_code,l.direction,l.amount_minor from public.fimaac_entry_draft_lines l where l.entry_id=source.draft_id))
   or exists((select l.line_number,l.account_code,l.direction,l.amount_minor from public.fimaac_entry_draft_lines l where l.entry_id=source.draft_id)
       except (select l.line_number,l.account_code,l.direction,l.amount_minor from public.fimaac_posted_lines l where l.entry_id=p_entry)) then
   raise exception 'Écriture source incohérente' using errcode='22023'; end if;
 select count(*),coalesce(sum(l.amount_minor) filter(where l.direction='debit'),0),coalesce(sum(l.amount_minor) filter(where l.direction='credit'),0)
 into n,deb,cred from public.fimaac_posted_lines l where l.entry_id=p_entry;
 if n<2 or n>100 or deb<=0 or deb<>cred then raise exception 'Écriture source déséquilibrée' using errcode='22023'; end if;
 insert into public.fimaac_posting_counters(organization_id,company_id,period_id,journal_id,last_number) values(org,source.company_id,p_period,source.journal_id,1)
 on conflict(period_id,journal_id) do update set last_number=public.fimaac_posting_counters.last_number+1 returning last_number into num;
 insert into public.fimaac_posted_entries(organization_id,company_id,period_id,journal_id,draft_id,request_id,approved_by,draft_digest,entry_number,entry_date,label,reversal_of,reversal_reason)
 values(org,source.company_id,p_period,source.journal_id,null,p_request,auth.uid(),source.draft_digest,num,p_date,'Contrepassation : '||trim(p_reason),p_entry,trim(p_reason)) returning id into result;
 insert into public.fimaac_posted_lines(organization_id,company_id,entry_id,line_number,account_code,account_label,direction,amount_minor)
 select org,source.company_id,result,l.line_number,l.account_code,l.account_label,case l.direction when 'debit' then 'credit' else 'debit' end,l.amount_minor
 from public.fimaac_posted_lines l where l.entry_id=p_entry order by l.line_number;
 update public.fimaac_posted_entries set sealed=true where id=result;
 return result;
end $$;
revoke all on function public.fimaac_reverse_entry(uuid,uuid,date,text,uuid,boolean) from public,anon,authenticated;
