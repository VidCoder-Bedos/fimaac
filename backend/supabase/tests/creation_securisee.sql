-- Projet de test ou base vide uniquement. Les données synthétiques sont annulées.
begin;
-- Les droits sont accordés seulement le temps du test, puis annulés.
grant execute on function public.fimaac_create_organization(text, text) to authenticated;
grant execute on function public.fimaac_create_company(uuid, text, text, text) to authenticated;
do $$
declare
  owner_id uuid := gen_random_uuid(); other_id uuid := gen_random_uuid(); pending_id uuid := gen_random_uuid();
  org_id uuid; company_id uuid; denied boolean;
begin
  insert into auth.users (id, email, email_confirmed_at) values
    (owner_id, owner_id::text || '@example.invalid', now()),
    (other_id, other_id::text || '@example.invalid', now()),
    (pending_id, pending_id::text || '@example.invalid', null);
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', owner_id::text, true);
  org_id := public.fimaac_create_organization(' Organisation test ', 'TG');
  company_id := public.fimaac_create_company(org_id, ' Entreprise test ', 'TG', 'XOF');
  if not exists (select 1 from public.fimaac_memberships m where m.organization_id = org_id and m.user_id = owner_id and m.role = 'owner') then raise exception 'Propriétaire non créé'; end if;
  if not exists (select 1 from public.fimaac_companies c where c.id = company_id and c.name = 'Entreprise test') then raise exception 'Entreprise non créée'; end if;
  denied := false;
  begin perform public.fimaac_create_company(org_id, 'Invalide', 'tg', 'XOF'); exception when invalid_parameter_value then denied := true; end;
  if not denied then raise exception 'Pays invalide accepté'; end if;
  perform set_config('request.jwt.claim.sub', other_id::text, true);
  denied := false;
  begin perform public.fimaac_create_company(org_id, 'Non autorisé', 'TG', 'XOF'); exception when insufficient_privilege then denied := true; end;
  if not denied then raise exception 'Non-membre autorisé'; end if;
  perform set_config('request.jwt.claim.sub', pending_id::text, true);
  denied := false;
  begin perform public.fimaac_create_organization('Non confirmé', 'TG'); exception when insufficient_privilege then denied := true; end;
  if not denied then raise exception 'Compte non confirmé autorisé'; end if;
  if has_function_privilege('anon', 'public.fimaac_create_organization(text,text)', 'execute') or has_table_privilege('authenticated', 'public.fimaac_security_events', 'select') then raise exception 'Privilèges excessifs'; end if;
  execute 'reset role';
  if (select count(*) from public.fimaac_security_events where organization_id = org_id and actor_id = owner_id) <> 2 then raise exception 'Journal incorrect'; end if;
end $$;
rollback;
