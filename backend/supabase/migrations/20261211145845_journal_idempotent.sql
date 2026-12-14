-- Demande idempotente de création de journal, fermée aux clients.
create table public.fimaac_journal_requests (
 actor_id uuid not null references auth.users(id) on delete restrict,
 request_id uuid not null,
 payload_hash bytea not null check (octet_length(payload_hash)=32),
 journal_id uuid not null references public.fimaac_journals(id) on delete restrict,
 created_at timestamptz not null default clock_timestamp(),
 primary key(actor_id,request_id)
);
alter table public.fimaac_journal_requests enable row level security;
revoke all on public.fimaac_journal_requests from public,anon,authenticated;

create function public.fimaac_create_journal_once(p_request_id uuid,p_company_id uuid,p_code text,p_name text)
returns uuid language plpgsql security definer set search_path=pg_catalog as $$
declare u uuid:=auth.uid(); h bytea; previous public.fimaac_journal_requests%rowtype; result uuid;
begin
 if not public.fimaac_active_account() or not public.fimaac_mfa_satisfied() then raise exception 'Accès refusé' using errcode='42501'; end if;
 if p_request_id is null or p_company_id is null or p_code is null or upper(trim(p_code)) !~ '^[A-Z0-9][A-Z0-9-]{0,19}$'
   or p_name is null or length(trim(p_name)) not between 1 and 200 then raise exception 'Données invalides' using errcode='22023'; end if;
 -- Le verrou sur l'appartenance protège aussi les rejeux contre une révocation simultanée.
 perform 1 from public.fimaac_companies c join public.fimaac_memberships m on m.organization_id=c.organization_id
 where c.id=p_company_id and m.user_id=u and m.role in ('owner','admin') for share of m;
 if not found then raise exception 'Accès refusé' using errcode='42501'; end if;
 h:=sha256(convert_to(jsonb_build_array(p_company_id,p_code,p_name)::text,'UTF8'));
 perform pg_advisory_xact_lock(hashtextextended('fimaac:journal:' || u::text || ':' || p_request_id::text,0));
 select * into previous from public.fimaac_journal_requests where actor_id=u and request_id=p_request_id;
 if found then
   if previous.payload_hash <> h then raise exception 'Identifiant déjà utilisé pour une autre demande' using errcode='22023'; end if;
   return previous.journal_id;
 end if;
 result:=public.fimaac_create_journal(p_company_id,p_code,p_name);
 insert into public.fimaac_journal_requests(actor_id,request_id,payload_hash,journal_id) values(u,p_request_id,h,result);
 return result;
end $$;
revoke all on function public.fimaac_create_journal_once(uuid,uuid,text,text) from public,anon,authenticated;
