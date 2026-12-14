-- Parcours synthétique sur base de test ou vide, annulé intégralement.
begin;
grant execute on function public.fimaac_create_organization(text,text) to authenticated;
grant execute on function public.fimaac_create_company(uuid,text,text,text) to authenticated;
grant execute on function public.fimaac_create_journal(uuid,text,text) to authenticated;
grant execute on function public.fimaac_create_entry_draft(uuid,date,text,jsonb) to authenticated;
do $$
declare u uuid := gen_random_uuid(); other_id uuid := gen_random_uuid(); org_id uuid; company_id uuid; journal_id uuid; entry_id uuid; denied boolean;
begin
 insert into auth.users(id,email,email_confirmed_at) values(u,u::text||'@example.invalid',now()),(other_id,other_id::text||'@example.invalid',now());
 perform set_config('request.jwt.claim.sub',u::text,true); execute 'set local role authenticated';
 org_id := public.fimaac_create_organization('Cabinet test','TG');
 company_id := public.fimaac_create_company(org_id,'Entreprise test','TG','XOF');
 journal_id := public.fimaac_create_journal(company_id,'ACH','Achats');
 entry_id := public.fimaac_create_entry_draft(journal_id,current_date,'Facture test','[{"account_code":"601","direction":"debit","amount_minor":"295000"},{"account_code":"401","direction":"credit","amount_minor":"295000"}]'::jsonb);
 if not exists(select 1 from public.fimaac_check_entry_draft(entry_id) where balanced and line_count=2 and debit_minor='295000') then raise exception 'Parcours incomplet'; end if;
 perform set_config('request.jwt.claim.sub',other_id::text,true);
 if exists(select 1 from public.fimaac_entry_drafts where id=entry_id) or exists(select 1 from public.fimaac_check_entry_draft(entry_id)) then raise exception 'Fuite inter-organisations'; end if;
 denied:=false; begin perform public.fimaac_create_entry_draft(journal_id,current_date,'Intrusion','[{"account_code":"601","direction":"debit","amount_minor":"1"}]'::jsonb); exception when insufficient_privilege then denied:=true; end; if not denied then raise exception 'Écriture externe autorisée'; end if;
 execute 'reset role';
 if (select count(*) from public.fimaac_security_events where organization_id=org_id and actor_id=u)<>4 then raise exception 'Traçabilité incomplète'; end if;
end $$;
rollback;
