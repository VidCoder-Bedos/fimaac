-- Exécuter sur une base vide ou de test ; tout est annulé.
begin;
grant execute on function public.fimaac_create_journal(uuid,text,text) to authenticated;
do $$
declare owner_id uuid := gen_random_uuid(); accountant_id uuid := gen_random_uuid(); other_id uuid := gen_random_uuid(); pending_id uuid := gen_random_uuid(); org_id uuid := gen_random_uuid(); company_id uuid := gen_random_uuid(); journal_id uuid; blocked boolean;
begin
 insert into auth.users(id,email,email_confirmed_at) values (owner_id,owner_id::text||'@example.invalid',now()),(accountant_id,accountant_id::text||'@example.invalid',now()),(other_id,other_id::text||'@example.invalid',now()),(pending_id,pending_id::text||'@example.invalid',null);
 insert into public.fimaac_organizations(id,name,country_code) values(org_id,'Test','TG');
 insert into public.fimaac_companies(id,organization_id,name,country_code,currency_code) values(company_id,org_id,'Test','TG','XOF');
 insert into public.fimaac_memberships(organization_id,user_id,role) values(org_id,owner_id,'owner'),(org_id,accountant_id,'accountant'),(org_id,pending_id,'owner');
 perform set_config('request.jwt.claim.sub',owner_id::text,true); execute 'set local role authenticated';
 journal_id := public.fimaac_create_journal(company_id,' ach-av ',' Achats ');
 if not exists(select 1 from public.fimaac_journals where id=journal_id and code='ACH-AV' and name='Achats') then raise exception 'Journal non créé'; end if;
 blocked := false; begin perform public.fimaac_create_journal(company_id,'ACH-AV','Doublon'); exception when unique_violation then blocked := true; end; if not blocked then raise exception 'Doublon accepté'; end if;
 blocked := false; begin perform public.fimaac_create_journal(company_id,'!','Invalide'); exception when invalid_parameter_value then blocked := true; end; if not blocked then raise exception 'Code invalide accepté'; end if;
 perform set_config('request.jwt.claim.sub',accountant_id::text,true); blocked := false; begin perform public.fimaac_create_journal(company_id,'VEN','Non autorisé'); exception when insufficient_privilege then blocked := true; end; if not blocked then raise exception 'Comptable autorisé'; end if;
 perform set_config('request.jwt.claim.sub',other_id::text,true); blocked := false; begin perform public.fimaac_create_journal(company_id,'VEN','Non autorisé'); exception when insufficient_privilege then blocked := true; end; if not blocked then raise exception 'Externe autorisé'; end if;
 perform set_config('request.jwt.claim.sub',pending_id::text,true); blocked := false; begin perform public.fimaac_create_journal(company_id,'VEN','Non confirmé'); exception when insufficient_privilege then blocked := true; end; if not blocked then raise exception 'Compte non confirmé autorisé'; end if;
 execute 'reset role';
 if (select count(*) from public.fimaac_security_events where organization_id=org_id and actor_id=owner_id and event_type='journal_created' and subject_id=journal_id) <> 1 then raise exception 'Journal de sécurité absent'; end if;
 if (select count(*) from public.fimaac_journals where organization_id=org_id) <> 1 then raise exception 'Opération non atomique'; end if;
end $$;
rollback;
