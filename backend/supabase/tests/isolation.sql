-- À exécuter uniquement dans un projet de test ou une base vide.
-- Toutes les données synthétiques sont annulées, même en cas d'échec.
begin;
do $$
declare
  u1 uuid := gen_random_uuid(); u2 uuid := gen_random_uuid(); u3 uuid := gen_random_uuid();
  o1 uuid := gen_random_uuid(); o2 uuid := gen_random_uuid();
  c1 uuid := gen_random_uuid(); c2 uuid := gen_random_uuid();
  n integer;
begin
  insert into auth.users(id,email,email_confirmed_at) values
    (u1, u1::text || '@example.invalid',now()), (u2, u2::text || '@example.invalid',now()),
    (u3, u3::text || '@example.invalid',now());
  insert into public.fimaac_organizations (id, name, country_code) values
    (o1, 'Organisation test A', 'TG'), (o2, 'Organisation test B', 'TG');
  insert into public.fimaac_memberships (organization_id, user_id, role) values
    (o1, u1, 'owner'), (o2, u2, 'owner');
  insert into public.fimaac_companies (id, organization_id, name, country_code, currency_code) values
    (c1, o1, 'Entreprise test A', 'TG', 'XOF'), (c2, o2, 'Entreprise test B', 'TG', 'XOF');

  perform set_config('request.jwt.claim.sub', u1::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.fimaac_organizations where id in (o1, o2);
  if n <> 1 or not exists (select 1 from public.fimaac_organizations where id = o1) then raise exception 'Isolation organisations A échouée'; end if;
  select count(*) into n from public.fimaac_memberships where user_id in (u1, u2);
  if n <> 1 or not exists (select 1 from public.fimaac_memberships where user_id = u1) then raise exception 'Isolation membres A échouée'; end if;
  select count(*) into n from public.fimaac_companies where id in (c1, c2);
  if n <> 1 or not exists (select 1 from public.fimaac_companies where id = c1) then raise exception 'Isolation entreprises A échouée'; end if;
  perform set_config('request.jwt.claim.sub', u2::text, true);
  if exists (select 1 from public.fimaac_companies where id = c1) or not exists (select 1 from public.fimaac_companies where id = c2) then raise exception 'Isolation entreprises B échouée'; end if;
  perform set_config('request.jwt.claim.sub', u3::text, true);
  if exists (select 1 from public.fimaac_companies where id in (c1,c2)) or exists (select 1 from public.fimaac_organizations where id in (o1,o2)) then raise exception 'Utilisateur sans organisation non isolé'; end if;
  if has_table_privilege('authenticated', 'public.fimaac_companies', 'insert') or has_table_privilege('anon', 'public.fimaac_companies', 'select') then raise exception 'Droits trop larges'; end if;
  execute 'reset role';
end $$;
rollback;
