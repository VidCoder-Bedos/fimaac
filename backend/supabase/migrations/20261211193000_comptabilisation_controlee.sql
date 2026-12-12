-- Comptabilisation expérimentale, intégralement fermée aux clients.
-- Ne constitue pas une validation des règles fiscales ou du plan comptable.
create table public.fimaac_periods (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null, company_id uuid not null,
 starts_on date not null, ends_on date not null, state text not null default 'open' check(state in ('open','closed')),
 created_by uuid not null references auth.users(id) on delete restrict, created_at timestamptz not null default now(),
 closed_by uuid references auth.users(id) on delete restrict, closed_at timestamptz,
 foreign key(organization_id,company_id) references public.fimaac_companies(organization_id,id) on delete restrict,
 unique(organization_id,company_id,id),
 check(starts_on between '1900-01-01' and '9999-12-31' and ends_on between starts_on and '9999-12-31'),
 check((state='open' and closed_by is null and closed_at is null) or (state='closed' and closed_by is not null and closed_at is not null))
);
create index fimaac_periods_company_dates on public.fimaac_periods(company_id,starts_on,ends_on);
create table public.fimaac_posting_counters (
 organization_id uuid not null, company_id uuid not null, period_id uuid not null, journal_id uuid not null,
 last_number bigint not null check(last_number>0), primary key(period_id,journal_id),
 foreign key(organization_id,company_id,period_id) references public.fimaac_periods(organization_id,company_id,id) on delete restrict,
 foreign key(organization_id,company_id,journal_id) references public.fimaac_journals(organization_id,company_id,id) on delete restrict
);
create table public.fimaac_posted_entries (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null, company_id uuid not null, period_id uuid not null, journal_id uuid not null,
 draft_id uuid not null unique, request_id uuid not null, approved_by uuid not null references auth.users(id) on delete restrict,
 draft_digest text not null check(draft_digest ~ '^[0-9a-f]{64}$'), entry_number bigint not null check(entry_number>0),
 entry_date date not null, label text not null, sealed boolean not null default false, approved_at timestamptz not null default clock_timestamp(),
 unique(approved_by,request_id), unique(period_id,journal_id,entry_number), unique(organization_id,company_id,id),
 foreign key(organization_id,company_id,period_id) references public.fimaac_periods(organization_id,company_id,id) on delete restrict,
 foreign key(organization_id,company_id,journal_id) references public.fimaac_journals(organization_id,company_id,id) on delete restrict,
 foreign key(organization_id,company_id,draft_id) references public.fimaac_entry_drafts(organization_id,company_id,id) on delete restrict
);
create table public.fimaac_posted_lines (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null, company_id uuid not null, entry_id uuid not null,
 line_number integer not null check(line_number>0), account_code text not null, account_label text not null check(length(trim(account_label)) between 1 and 200), direction text not null check(direction in ('debit','credit')),
 amount_minor bigint not null check(amount_minor>0), unique(entry_id,line_number),
 foreign key(organization_id,company_id,entry_id) references public.fimaac_posted_entries(organization_id,company_id,id) on delete restrict
);
alter table public.fimaac_periods enable row level security;
alter table public.fimaac_posting_counters enable row level security;
alter table public.fimaac_posted_entries enable row level security;
alter table public.fimaac_posted_lines enable row level security;
revoke all on public.fimaac_periods,public.fimaac_posting_counters,public.fimaac_posted_entries,public.fimaac_posted_lines from public,anon,authenticated;

-- Tous les futurs chemins de modification des lignes doivent prendre ce même verrou parent.
create function public.fimaac_guard_draft_lines() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare entry uuid;
begin
 if tg_op='UPDATE' and (new.entry_id<>old.entry_id or new.organization_id<>old.organization_id or new.company_id<>old.company_id) then raise exception 'Déplacement interdit' using errcode='42501'; end if;
 entry:=case when tg_op='DELETE' then old.entry_id else new.entry_id end;
 perform 1 from public.fimaac_entry_drafts d where d.id=entry for update;
 if exists(select 1 from public.fimaac_posted_entries p where p.draft_id=entry) then raise exception 'Brouillon comptabilisé immuable' using errcode='42501'; end if;
 if tg_op='DELETE' then return old; else return new; end if;
end $$;
revoke all on function public.fimaac_guard_draft_lines() from public,anon,authenticated;
create trigger fimaac_guard_draft_lines before insert or update or delete on public.fimaac_entry_draft_lines for each row execute function public.fimaac_guard_draft_lines();
create function public.fimaac_guard_posted_draft() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if exists(select 1 from public.fimaac_posted_entries p where p.draft_id=old.id) then raise exception 'Brouillon comptabilisé immuable' using errcode='42501'; end if;
 if tg_op='DELETE' then return old; else return new; end if;
end $$;
revoke all on function public.fimaac_guard_posted_draft() from public,anon,authenticated;
create trigger fimaac_guard_posted_draft before update or delete on public.fimaac_entry_drafts for each row execute function public.fimaac_guard_posted_draft();
create function public.fimaac_guard_posted_record() returns trigger language plpgsql set search_path=pg_catalog as $$
begin raise exception 'Écriture comptabilisée immuable' using errcode='42501'; end $$;
revoke all on function public.fimaac_guard_posted_record() from public,anon,authenticated;
-- Le scellement est la seule mise à jour autorisée de l'en-tête ; il doit
-- intervenir dans la transaction d'insertion avant le contrôle différé.
create function public.fimaac_guard_posted_entry() returns trigger language plpgsql set search_path=pg_catalog as $$
begin
 if tg_op='UPDATE' and not old.sealed and new.sealed and (to_jsonb(new)-'sealed')=(to_jsonb(old)-'sealed') then return new; end if;
 raise exception 'Écriture comptabilisée immuable' using errcode='42501';
end $$;
revoke all on function public.fimaac_guard_posted_entry() from public,anon,authenticated;
create trigger fimaac_guard_posted_entry before update or delete on public.fimaac_posted_entries for each row execute function public.fimaac_guard_posted_entry();
create trigger fimaac_guard_posted_lines before update or delete on public.fimaac_posted_lines for each row execute function public.fimaac_guard_posted_record();
create function public.fimaac_guard_posted_line_insert() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare locked boolean;
begin
 select e.sealed into locked from public.fimaac_posted_entries e where e.id=new.entry_id for update;
 if not found or locked then raise exception 'Écriture comptabilisée immuable' using errcode='42501'; end if;
 return new;
end $$;
revoke all on function public.fimaac_guard_posted_line_insert() from public,anon,authenticated;
create trigger fimaac_guard_posted_line_insert before insert on public.fimaac_posted_lines for each row execute function public.fimaac_guard_posted_line_insert();
-- Interdit de valider une transaction avec une écriture incomplète ou déséquilibrée.
create function public.fimaac_require_sealed_entry() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare locked boolean; n bigint; deb numeric; cred numeric;
begin
 select e.sealed into locked from public.fimaac_posted_entries e where e.id=new.id;
 select count(*),coalesce(sum(l.amount_minor) filter(where l.direction='debit'),0),coalesce(sum(l.amount_minor) filter(where l.direction='credit'),0)
 into n,deb,cred from public.fimaac_posted_lines l where l.entry_id=new.id;
 if locked is distinct from true or n<2 or n>100 or deb<=0 or deb<>cred then raise exception 'Écriture incomplète ou déséquilibrée' using errcode='23514'; end if;
 return null;
end $$;
revoke all on function public.fimaac_require_sealed_entry() from public,anon,authenticated;
create constraint trigger fimaac_require_sealed_entry after insert or update on public.fimaac_posted_entries deferrable initially deferred for each row execute function public.fimaac_require_sealed_entry();

-- Contrôle partagé, verrouille les droits ; aucun accès accordé par cette fonction.
create function public.fimaac_lock_accounting_access(p_company uuid,p_admin_only boolean) returns uuid
language plpgsql security definer set search_path=pg_catalog as $$
declare org uuid; role_name text;
begin
 if not public.fimaac_active_account() or not public.fimaac_mfa_satisfied() then raise exception 'Accès refusé' using errcode='42501'; end if;
 select c.organization_id,m.role into org,role_name from public.fimaac_companies c join public.fimaac_memberships m on m.organization_id=c.organization_id
 where c.id=p_company and m.user_id=auth.uid() and (m.role in ('owner','admin') or (not p_admin_only and m.role='accountant')) for share of m;
 if not found then raise exception 'Accès refusé' using errcode='42501'; end if;
 if role_name='accountant' then
   perform 1 from public.fimaac_company_access a where a.organization_id=org and a.company_id=p_company and a.user_id=auth.uid() for key share;
   if not found then raise exception 'Accès refusé' using errcode='42501'; end if;
 end if;
 return org;
end $$;
revoke all on function public.fimaac_lock_accounting_access(uuid,boolean) from public,anon,authenticated;
create function public.fimaac_create_period(p_company uuid,p_start date,p_end date) returns uuid
language plpgsql security definer set search_path=pg_catalog as $$
declare org uuid; p uuid;
begin
 org:=public.fimaac_lock_accounting_access(p_company,true);
 if p_start is null or p_end is null or p_start<'1900-01-01' or p_end>'9999-12-31' or p_start>p_end then raise exception 'Dates invalides' using errcode='22023'; end if;
 perform pg_advisory_xact_lock(hashtextextended('fimaac:period:'||p_company::text,0));
 if exists(select 1 from public.fimaac_periods x where x.company_id=p_company and x.starts_on<=p_end and x.ends_on>=p_start) then raise exception 'Période chevauchante' using errcode='22023'; end if;
 insert into public.fimaac_periods(organization_id,company_id,starts_on,ends_on,created_by) values(org,p_company,p_start,p_end,auth.uid()) returning id into p;
 return p;
end $$;
revoke all on function public.fimaac_create_period(uuid,date,date) from public,anon,authenticated;
create function public.fimaac_close_period(p_period uuid) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
declare c uuid; n integer;
begin
 select company_id into c from public.fimaac_periods where id=p_period;
 if not found then raise exception 'Accès refusé' using errcode='42501'; end if;
 perform public.fimaac_lock_accounting_access(c,true);
 update public.fimaac_periods set state='closed',closed_by=auth.uid(),closed_at=clock_timestamp() where id=p_period and state='open';
 get diagnostics n=row_count; return n=1;
end $$;
revoke all on function public.fimaac_close_period(uuid) from public,anon,authenticated;

-- Le digest couvre l'en-tête et chaque ligne : un contrôle obsolète est refusé.
create function public.fimaac_draft_digest(p_draft uuid) returns text language sql stable security definer set search_path=pg_catalog as $$
 select encode(sha256(convert_to(jsonb_build_array(d.id,d.organization_id,d.company_id,d.journal_id,d.entry_date,d.label,
 coalesce((select jsonb_agg(jsonb_build_array(l.id,l.line_number,l.account_code,l.direction,l.amount_minor::text) order by l.line_number) from public.fimaac_entry_draft_lines l where l.entry_id=d.id),'[]'::jsonb))::text,'UTF8')),'hex')
 from public.fimaac_entry_drafts d where d.id=p_draft;
$$;
revoke all on function public.fimaac_draft_digest(uuid) from public,anon,authenticated;
create function public.fimaac_review_draft(p_draft uuid) returns table(digest text,line_count bigint,debit_minor text,credit_minor text,balanced boolean)
language plpgsql stable security definer set search_path=pg_catalog as $$
declare c uuid; n bigint; deb numeric; cred numeric;
begin
 select company_id into c from public.fimaac_entry_drafts where id=p_draft;
 if not found then raise exception 'Accès refusé' using errcode='42501'; end if;
 -- Pas de verrou d'autorisation dans cet aperçu ; le contrôle sera répété à l'écriture.
 if not public.fimaac_active_account() or not public.fimaac_mfa_satisfied() or not exists(select 1 from public.fimaac_memberships m join public.fimaac_companies co on co.organization_id=m.organization_id where co.id=c and m.user_id=auth.uid() and (m.role in ('owner','admin') or (m.role='accountant' and exists(select 1 from public.fimaac_company_access a where a.organization_id=m.organization_id and a.company_id=c and a.user_id=m.user_id)))) then raise exception 'Accès refusé' using errcode='42501'; end if;
 select count(*),coalesce(sum(l.amount_minor) filter(where l.direction='debit'),0),coalesce(sum(l.amount_minor) filter(where l.direction='credit'),0) into n,deb,cred from public.fimaac_entry_draft_lines l where l.entry_id=p_draft;
 return query select public.fimaac_draft_digest(p_draft),n,deb::text,cred::text,(n>=2 and deb>0 and deb=cred);
end $$;
revoke all on function public.fimaac_review_draft(uuid) from public,anon,authenticated;

-- p_consent n'est pas une preuve technique d'action humaine : l'interface future
-- devra afficher les détails et recueillir une validation explicite distincte.
create function public.fimaac_post_draft(p_draft uuid,p_period uuid,p_request uuid,p_digest text,p_consent boolean) returns uuid
language plpgsql security definer set search_path=pg_catalog as $$
declare d public.fimaac_entry_drafts%rowtype; period public.fimaac_periods%rowtype; existing public.fimaac_posted_entries%rowtype; org uuid; n bigint; deb numeric; cred numeric; num bigint; posted uuid;
begin
 if p_draft is null or p_period is null or p_request is null or p_digest is null or p_digest !~ '^[0-9a-f]{64}$' or p_consent is distinct from true then raise exception 'Validation explicite requise' using errcode='22023'; end if;
 select * into d from public.fimaac_entry_drafts where id=p_draft;
 if not found then raise exception 'Accès refusé' using errcode='42501'; end if;
 org:=public.fimaac_lock_accounting_access(d.company_id,false);
 -- Évite les collisions de clé entre brouillons distincts pour le même acteur.
 perform pg_advisory_xact_lock(hashtextextended('fimaac:posting:'||auth.uid()::text||':'||p_request::text,0));
 select * into d from public.fimaac_entry_drafts where id=p_draft for update;
 select * into existing from public.fimaac_posted_entries p where p.approved_by=auth.uid() and p.request_id=p_request;
 if found then
   if existing.sealed is not true or existing.draft_id is distinct from p_draft or existing.period_id is distinct from p_period or existing.draft_digest is distinct from p_digest then raise exception 'Identifiant déjà utilisé' using errcode='22023'; end if;
   return existing.id;
 end if;
 if exists(select 1 from public.fimaac_posted_entries p where p.draft_id=p_draft) then raise exception 'Brouillon déjà comptabilisé' using errcode='22023'; end if;
 select * into period from public.fimaac_periods p where p.id=p_period and p.organization_id=org and p.company_id=d.company_id for share;
 if not found or period.state<>'open' or d.entry_date not between period.starts_on and period.ends_on then raise exception 'Période indisponible' using errcode='22023'; end if;
 if public.fimaac_draft_digest(p_draft)<>p_digest then raise exception 'Brouillon modifié depuis le contrôle' using errcode='22023'; end if;
 select count(*),coalesce(sum(l.amount_minor) filter(where l.direction='debit'),0),coalesce(sum(l.amount_minor) filter(where l.direction='credit'),0) into n,deb,cred from public.fimaac_entry_draft_lines l where l.entry_id=p_draft;
 if n<2 or n>100 or deb<=0 or deb<>cred then raise exception 'Écriture déséquilibrée' using errcode='22023'; end if;
 -- Verrouille les comptes actifs dans un ordre stable : leur désactivation
 -- attend la fin de la validation, puis empêche les écritures ultérieures.
 perform a.code from public.fimaac_chart_accounts a where a.organization_id=org and a.company_id=d.company_id and a.active
   and a.code in (select l.account_code from public.fimaac_entry_draft_lines l where l.entry_id=d.id)
   order by a.code collate "C" for share;
 if exists(select 1 from public.fimaac_entry_draft_lines l left join public.fimaac_chart_accounts a
    on a.organization_id=org and a.company_id=d.company_id and a.code=l.account_code and a.active
    where l.entry_id=d.id and a.id is null) then raise exception 'Compte absent ou désactivé' using errcode='22023'; end if;
 insert into public.fimaac_posting_counters(organization_id,company_id,period_id,journal_id,last_number) values(org,d.company_id,p_period,d.journal_id,1)
 on conflict(period_id,journal_id) do update set last_number=public.fimaac_posting_counters.last_number+1 returning last_number into num;
 insert into public.fimaac_posted_entries(organization_id,company_id,period_id,journal_id,draft_id,request_id,approved_by,draft_digest,entry_number,entry_date,label)
 values(org,d.company_id,p_period,d.journal_id,d.id,p_request,auth.uid(),p_digest,num,d.entry_date,d.label) returning id into posted;
 insert into public.fimaac_posted_lines(organization_id,company_id,entry_id,line_number,account_code,account_label,direction,amount_minor)
 select org,d.company_id,posted,l.line_number,l.account_code,a.label,l.direction,l.amount_minor from public.fimaac_entry_draft_lines l
 join public.fimaac_chart_accounts a on a.organization_id=org and a.company_id=d.company_id and a.code=l.account_code and a.active
 where l.entry_id=d.id order by l.line_number;
 update public.fimaac_posted_entries set sealed=true where id=posted;
 return posted;
end $$;
revoke all on function public.fimaac_post_draft(uuid,uuid,uuid,text,boolean) from public,anon,authenticated;
