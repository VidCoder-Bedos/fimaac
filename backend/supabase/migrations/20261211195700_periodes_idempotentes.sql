-- Gestion préparatoire des périodes, aucune ouverture client.
create table public.fimaac_period_requests (
 actor_id uuid not null references auth.users(id) on delete restrict, request_id uuid not null,
 period_id uuid not null references public.fimaac_periods(id) on delete restrict,
 payload_hash bytea not null check(octet_length(payload_hash)=32), created_at timestamptz not null default clock_timestamp(),
 primary key(actor_id,request_id)
);
create index fimaac_period_requests_actor_time on public.fimaac_period_requests(actor_id,created_at desc,request_id desc);
alter table public.fimaac_period_requests enable row level security;
revoke all on public.fimaac_period_requests from public,anon,authenticated;

create function public.fimaac_create_period_once(p_company uuid,p_request uuid,p_start date,p_end date) returns uuid
language plpgsql security definer set search_path=pg_catalog as $$
declare h bytea; previous public.fimaac_period_requests%rowtype; created uuid;
begin
 perform public.fimaac_lock_accounting_access(p_company,true);
 if p_request is null or p_start is null or p_end is null or p_start<'1900-01-01' or p_end>'9999-12-31' or p_start>p_end then raise exception 'Données invalides' using errcode='22023'; end if;
 h:=sha256(convert_to(jsonb_build_array(p_company,p_start,p_end)::text,'UTF8'));
 perform pg_advisory_xact_lock(hashtextextended('fimaac:period-actor:'||auth.uid()::text,0));
 perform pg_advisory_xact_lock(hashtextextended('fimaac:period:'||p_company::text,0));
 select * into previous from public.fimaac_period_requests r where r.actor_id=auth.uid() and r.request_id=p_request;
 if found then
   if previous.payload_hash<>h then raise exception 'Identifiant déjà utilisé' using errcode='22023'; end if;
   return previous.period_id;
 end if;
 if (select count(*) from public.fimaac_period_requests r where r.actor_id=auth.uid() and r.created_at>clock_timestamp()-interval '1 hour')>=20
   or (select count(*) from public.fimaac_periods p where p.company_id=p_company)>=200 then raise exception 'Limite de périodes atteinte' using errcode='P0001'; end if;
 created:=public.fimaac_create_period(p_company,p_start,p_end);
 insert into public.fimaac_period_requests(actor_id,request_id,period_id,payload_hash) values(auth.uid(),p_request,created,h);
 return created;
end $$;
revoke all on function public.fimaac_create_period_once(uuid,uuid,date,date) from public,anon,authenticated;

create function public.fimaac_list_periods(p_company uuid,p_after_date date default null,p_after_id uuid default null,p_limit integer default 25)
returns table(id uuid,starts_on date,ends_on date,state text)
language plpgsql stable security definer set search_path=pg_catalog as $$
begin
 if p_company is null or p_limit is null or p_limit not between 1 and 50 or (p_after_date is null)<>(p_after_id is null) then raise exception 'Paramètres invalides' using errcode='22023'; end if;
 if not public.fimaac_active_account() or not public.fimaac_mfa_satisfied() or not exists(
   select 1 from public.fimaac_companies c join public.fimaac_memberships m on m.organization_id=c.organization_id
   where c.id=p_company and m.user_id=auth.uid() and (m.role in ('owner','admin') or (m.role='accountant' and exists(
    select 1 from public.fimaac_company_access a where a.organization_id=m.organization_id and a.company_id=c.id and a.user_id=m.user_id)))) then raise exception 'Accès refusé' using errcode='42501'; end if;
 return query select p.id,p.starts_on,p.ends_on,p.state from public.fimaac_periods p
 where p.company_id=p_company and (p_after_date is null or (p.starts_on,p.id)>(p_after_date,p_after_id)) order by p.starts_on,p.id limit p_limit;
end $$;
revoke all on function public.fimaac_list_periods(uuid,date,uuid,integer) from public,anon,authenticated;

create function public.fimaac_recent_period_requests() returns table(request_id uuid,period_id uuid,company_id uuid,starts_on date,ends_on date,state text,created_at timestamptz)
language sql stable security definer set search_path=pg_catalog as $$
 select r.request_id,p.id,p.company_id,p.starts_on,p.ends_on,p.state,r.created_at
 from public.fimaac_period_requests r join public.fimaac_periods p on p.id=r.period_id
 join public.fimaac_memberships m on m.organization_id=p.organization_id and m.user_id=(select auth.uid())
 where r.actor_id=(select auth.uid()) and public.fimaac_active_account() and public.fimaac_mfa_satisfied() and m.role in ('owner','admin') and r.created_at>now()-interval '24 hours'
 order by r.created_at desc,r.request_id desc limit 25;
$$;
revoke all on function public.fimaac_recent_period_requests() from public,anon,authenticated;

-- Lier explicitement une clôture au dossier affiché à l'utilisateur.
create function public.fimaac_close_period_for_company(p_company uuid,p_period uuid) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if p_company is null or p_period is null or not exists(select 1 from public.fimaac_periods p where p.id=p_period and p.company_id=p_company) then raise exception 'Accès refusé' using errcode='42501'; end if;
 return public.fimaac_close_period(p_period);
end $$;
revoke all on function public.fimaac_close_period_for_company(uuid,uuid) from public,anon,authenticated;
