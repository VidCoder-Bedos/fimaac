-- Référentiel saisi explicitement par dossier. Aucun plan légal n'est préchargé.
-- Tables et fonctions fermées aux clients jusqu'à audit et parcours complet.
create table public.fimaac_chart_accounts (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null, company_id uuid not null,
 code text not null check(length(code) between 1 and 30 and code=trim(code) and code !~ '[[:cntrl:]]'),
 label text not null check(length(trim(label)) between 1 and 200 and label=trim(label) and label !~ '[[:cntrl:]]'),
 active boolean not null default true, created_by uuid not null references auth.users(id) on delete restrict, created_at timestamptz not null default clock_timestamp(),
 deactivated_by uuid references auth.users(id) on delete restrict, deactivated_at timestamptz,
 unique(company_id,code), unique(organization_id,company_id,id),
 foreign key(organization_id,company_id) references public.fimaac_companies(organization_id,id) on delete restrict,
 check((active and deactivated_by is null and deactivated_at is null) or (not active and deactivated_by is not null and deactivated_at is not null))
);
create table public.fimaac_chart_account_requests (
 actor_id uuid not null references auth.users(id) on delete restrict, request_id uuid not null,
 account_id uuid not null references public.fimaac_chart_accounts(id) on delete restrict,
 payload_hash bytea not null check(octet_length(payload_hash)=32), created_at timestamptz not null default clock_timestamp(),
 primary key(actor_id,request_id)
);
create index fimaac_chart_account_requests_actor_time on public.fimaac_chart_account_requests(actor_id,created_at desc);
alter table public.fimaac_chart_accounts enable row level security;
alter table public.fimaac_chart_account_requests enable row level security;
revoke all on public.fimaac_chart_accounts,public.fimaac_chart_account_requests from public,anon,authenticated;

-- Code et libellé restent historiques : seule une désactivation irréversible
-- par la fonction autorisée est possible ; pas de suppression ou réactivation.
create function public.fimaac_guard_chart_account() returns trigger language plpgsql set search_path=pg_catalog as $$
begin
 if tg_op='UPDATE' and old.active and not new.active and new.deactivated_by is not null and new.deactivated_at is not null
   and (to_jsonb(new)-array['active','deactivated_by','deactivated_at'])=(to_jsonb(old)-array['active','deactivated_by','deactivated_at']) then return new; end if;
 raise exception 'Compte immuable' using errcode='42501';
end $$;
revoke all on function public.fimaac_guard_chart_account() from public,anon,authenticated;
create trigger fimaac_guard_chart_account before update or delete on public.fimaac_chart_accounts for each row execute function public.fimaac_guard_chart_account();

create function public.fimaac_create_chart_account_once(p_company uuid,p_request uuid,p_code text,p_label text) returns uuid
language plpgsql security definer set search_path=pg_catalog as $$
declare org uuid; h bytea; prev public.fimaac_chart_account_requests%rowtype; created uuid;
begin
 org:=public.fimaac_lock_accounting_access(p_company,true);
 if p_request is null or p_code is null or length(trim(p_code)) not between 1 and 30 or trim(p_code) ~ '[[:cntrl:]]'
   or p_label is null or length(trim(p_label)) not between 1 and 200 or trim(p_label) ~ '[[:cntrl:]]' then raise exception 'Compte invalide' using errcode='22023'; end if;
 h:=sha256(convert_to(jsonb_build_array(p_company,trim(p_code),trim(p_label))::text,'UTF8'));
 -- Ordre acteur puis entreprise partagé par toutes les créations.
 perform pg_advisory_xact_lock(hashtextextended('fimaac:chart-actor:'||auth.uid()::text,0));
 perform pg_advisory_xact_lock(hashtextextended('fimaac:chart-company:'||p_company::text,0));
 select * into prev from public.fimaac_chart_account_requests r where r.actor_id=auth.uid() and r.request_id=p_request;
 if found then
   if prev.payload_hash<>h then raise exception 'Identifiant déjà utilisé' using errcode='22023'; end if;
   return prev.account_id;
 end if;
 if (select count(*) from public.fimaac_chart_account_requests r where r.actor_id=auth.uid() and r.created_at>clock_timestamp()-interval '1 hour')>=200
   or (select count(*) from public.fimaac_chart_accounts a where a.company_id=p_company)>=2000 then raise exception 'Limite de comptes atteinte' using errcode='P0001'; end if;
 insert into public.fimaac_chart_accounts(organization_id,company_id,code,label,created_by) values(org,p_company,trim(p_code),trim(p_label),auth.uid()) returning id into created;
 insert into public.fimaac_chart_account_requests(actor_id,request_id,account_id,payload_hash) values(auth.uid(),p_request,created,h);
 return created;
end $$;
revoke all on function public.fimaac_create_chart_account_once(uuid,uuid,text,text) from public,anon,authenticated;

create function public.fimaac_deactivate_chart_account(p_company uuid,p_code text) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
declare n integer;
begin
 perform public.fimaac_lock_accounting_access(p_company,true);
 if p_code is null or length(p_code) not between 1 and 30 or p_code<>trim(p_code) then raise exception 'Compte invalide' using errcode='22023'; end if;
 update public.fimaac_chart_accounts set active=false,deactivated_by=auth.uid(),deactivated_at=clock_timestamp() where company_id=p_company and code=p_code and active;
 get diagnostics n=row_count; return n=1;
end $$;
revoke all on function public.fimaac_deactivate_chart_account(uuid,text) from public,anon,authenticated;

-- Consultation cloisonnée ; pagination indicative, pas un instantané multi-pages.
create function public.fimaac_list_chart_accounts(p_company uuid,p_after text default '',p_limit integer default 25)
returns table(id uuid,code text,label text,active boolean)
language plpgsql stable security definer set search_path=pg_catalog as $$
begin
 if p_company is null or p_after is null or length(p_after)>30 or p_after ~ '[[:cntrl:]]' or p_limit is null or p_limit not between 1 and 50 then raise exception 'Paramètres invalides' using errcode='22023'; end if;
 if not public.fimaac_active_account() or not public.fimaac_mfa_satisfied() or not exists(
   select 1 from public.fimaac_companies c join public.fimaac_memberships m on m.organization_id=c.organization_id
   where c.id=p_company and m.user_id=auth.uid() and (m.role in ('owner','admin') or (m.role='accountant' and exists(
    select 1 from public.fimaac_company_access a where a.organization_id=m.organization_id and a.company_id=c.id and a.user_id=m.user_id)))) then raise exception 'Accès refusé' using errcode='42501'; end if;
 return query select a.id,a.code,a.label,a.active from public.fimaac_chart_accounts a
 where a.company_id=p_company and a.code collate "C">p_after collate "C" order by a.code collate "C" limit p_limit;
end $$;
revoke all on function public.fimaac_list_chart_accounts(uuid,text,integer) from public,anon,authenticated;
