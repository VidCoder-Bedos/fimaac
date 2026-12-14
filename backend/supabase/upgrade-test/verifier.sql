-- CI uniquement, après les neuf migrations comptables tardives.
-- Les actions de vérification sont annulées ; le jeu initial reste en place.
begin;
do $$
declare f fimaac_ci_rattrapage.fixture%rowtype; p uuid; e uuid; h text; cle text; refuse boolean;
begin
 if current_database() not in ('fimaac_ordre_tardif','fimaac_rattrapage_restaure') then raise exception 'Base jetable attendue'; end if;
 select * into strict f from fimaac_ci_rattrapage.fixture;
 if f.instantane is distinct from fimaac_ci_rattrapage.instantane() then raise exception 'Données préexistantes modifiées par le rattrapage'; end if;
 if has_function_privilege('authenticated','public.fimaac_post_draft(uuid,uuid,uuid,text,boolean)','execute') or has_function_privilege('authenticated','public.fimaac_original_request_status(uuid)','execute') then raise exception 'Fonction client ouverte'; end if;
 perform set_config('request.jwt.claim.sub',f.acteur::text,true);
 if public.fimaac_create_organization_once('a3000000-0000-4000-8000-000000000003','Cabinet synthétique','TG')<>f.organisation or
    public.fimaac_create_company_once('a4000000-0000-4000-8000-000000000004',f.organisation,'Entreprise synthétique','TG','XOF')<>f.entreprise or
    public.fimaac_create_journal_once('a5000000-0000-4000-8000-000000000005',f.entreprise,'AC','Achats')<>f.journal or
    public.fimaac_create_entry_draft_once('a6000000-0000-4000-8000-000000000006',f.journal,'2026-03-01','Brouillon préexistant','[{"account_code":"601","direction":"debit","amount_minor":"9007199254740993"},{"account_code":"401","direction":"credit","amount_minor":"9007199254740993"}]'::jsonb)<>f.brouillon then
  raise exception 'Rejeu des demandes préexistantes différent';
 end if;
 select object_key into strict cle from public.fimaac_reserve_original('a7000000-0000-4000-8000-000000000007',f.entreprise,'document-synthetique.pdf','application/pdf',3);
 if cle<>f.cle_original or not exists(select 1 from public.fimaac_original_request_status('a7000000-0000-4000-8000-000000000007') where state='pending' and company_id=f.entreprise) then raise exception 'Réservation préexistante modifiée'; end if;
 perform public.fimaac_create_chart_account_once(f.entreprise,gen_random_uuid(),'401','Fournisseurs');
 perform public.fimaac_create_chart_account_once(f.entreprise,gen_random_uuid(),'601','Achats');
 p:=public.fimaac_create_period_once(f.entreprise,gen_random_uuid(),'2026-01-01','2026-12-31');
 h:=public.fimaac_preview_posting(f.entreprise,f.brouillon)->>'digest';
 e:=public.fimaac_post_draft(f.brouillon,p,gen_random_uuid(),h,true);
 if not exists(select 1 from public.fimaac_posted_entries where id=e and draft_id=f.brouillon and sealed) or
    (select net_debit_minor from public.fimaac_trial_balance(f.entreprise,'2026-01-01','2026-12-31') where account_code='601') <> '9007199254740993' then
  raise exception 'Comptabilisation du brouillon préexistant incorrecte';
 end if;
 perform set_config('request.jwt.claim.sub',f.autre::text,true);
 refuse:=false; begin perform public.fimaac_preview_posting(f.entreprise,f.brouillon); exception when insufficient_privilege then refuse:=true; end;
 if not refuse or exists(select 1 from public.fimaac_original_request_status('a7000000-0000-4000-8000-000000000007')) then raise exception 'Isolation du jeu préexistant rompue'; end if;
end $$;
set constraints fimaac_require_sealed_entry immediate;
rollback;
