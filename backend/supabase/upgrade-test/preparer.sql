-- CI uniquement : données synthétiques conservées dans la seconde base jetable.
-- Ne jamais exécuter sur Supabase ni sur une base contenant des données réelles.
begin;
do $$ begin
 if current_database() <> 'fimaac_ordre_tardif' or exists(select 1 from auth.users) or exists(select 1 from public.fimaac_organizations) then
  raise exception 'Une base jetable vide est requise';
 end if;
end $$;
create schema fimaac_ci_rattrapage;
revoke all on schema fimaac_ci_rattrapage from public, anon, authenticated;
create table fimaac_ci_rattrapage.fixture (acteur uuid, autre uuid, organisation uuid, entreprise uuid, journal uuid, brouillon uuid, cle_original text, instantane jsonb);
create function fimaac_ci_rattrapage.instantane() returns jsonb language sql stable as $$
 select jsonb_build_object(
  'users',(select jsonb_agg(to_jsonb(t) order by t.id) from auth.users t),
  'organisations',(select jsonb_agg(to_jsonb(t) order by t.id) from public.fimaac_organizations t),
  'memberships',(select jsonb_agg(to_jsonb(t) order by t.organization_id,t.user_id) from public.fimaac_memberships t),
  'entreprises',(select jsonb_agg(to_jsonb(t) order by t.id) from public.fimaac_companies t),
  'journaux',(select jsonb_agg(to_jsonb(t) order by t.id) from public.fimaac_journals t),
  'brouillons',(select jsonb_agg(to_jsonb(t) order by t.id) from public.fimaac_entry_drafts t),
  'lignes',(select jsonb_agg(to_jsonb(t) order by t.id) from public.fimaac_entry_draft_lines t),
  'demandes_brouillons',(select jsonb_agg(to_jsonb(t) order by t.actor_id,t.request_id) from public.fimaac_draft_requests t),
  'reservations',(select jsonb_agg(to_jsonb(t) order by t.actor_id,t.request_id) from public.fimaac_original_reservations t)
 )
$$;
do $$
declare u uuid:='a1000000-0000-4000-8000-000000000001'; x uuid:='a2000000-0000-4000-8000-000000000002'; o uuid; c uuid; j uuid; d uuid; cle text;
begin
 insert into auth.users(id,email,email_confirmed_at) values(u,'rattrapage@example.invalid',now()),(x,'autre-rattrapage@example.invalid',now());
 perform set_config('request.jwt.claim.sub',u::text,true);
 o:=public.fimaac_create_organization_once('a3000000-0000-4000-8000-000000000003','Cabinet synthétique','TG');
 c:=public.fimaac_create_company_once('a4000000-0000-4000-8000-000000000004',o,'Entreprise synthétique','TG','XOF');
 j:=public.fimaac_create_journal_once('a5000000-0000-4000-8000-000000000005',c,'AC','Achats');
 d:=public.fimaac_create_entry_draft_once('a6000000-0000-4000-8000-000000000006',j,'2026-03-01','Brouillon préexistant','[{"account_code":"601","direction":"debit","amount_minor":"9007199254740993"},{"account_code":"401","direction":"credit","amount_minor":"9007199254740993"}]'::jsonb);
 select object_key into strict cle from public.fimaac_reserve_original('a7000000-0000-4000-8000-000000000007',c,'document-synthetique.pdf','application/pdf',3);
 insert into fimaac_ci_rattrapage.fixture values(u,x,o,c,j,d,cle,fimaac_ci_rattrapage.instantane());
end $$;
commit;
