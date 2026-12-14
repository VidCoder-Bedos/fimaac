-- Projet de test ou base vide exclusivement : toutes les données sont annulées.
begin;
do $$
declare u uuid := gen_random_uuid(); v uuid := gen_random_uuid(); x uuid := gen_random_uuid(); o uuid := gen_random_uuid(); c uuid := gen_random_uuid(); j uuid := gen_random_uuid(); e uuid := gen_random_uuid(); r record;
begin
 insert into auth.users(id,email,email_confirmed_at) values (u,u::text||'@example.invalid',now()),(v,v::text||'@example.invalid',now()),(x,x::text||'@example.invalid',now());
 insert into public.fimaac_organizations(id,name,country_code) values(o,'Test','TG');
 insert into public.fimaac_memberships(organization_id,user_id,role) values(o,u,'accountant'),(o,v,'viewer');
 insert into public.fimaac_companies(id,organization_id,name,country_code,currency_code) values(c,o,'Test','TG','XOF');
 insert into public.fimaac_company_access(organization_id,company_id,user_id) values(o,c,u),(o,c,v);
 insert into public.fimaac_journals(id,organization_id,company_id,code,name) values(j,o,c,'AC','Test');
 insert into public.fimaac_entry_drafts(id,organization_id,company_id,journal_id,entry_date,label,created_by) values(e,o,c,j,current_date,'Test',u);
 perform set_config('request.jwt.claim.sub',u::text,true); execute 'set local role authenticated';
 select * into r from public.fimaac_check_entry_draft(e);
 if r.line_count <> 0 or r.balanced or r.debit_minor <> '0' then raise exception 'Brouillon vide accepté'; end if;
 execute 'reset role';
 insert into public.fimaac_entry_draft_lines(organization_id,company_id,entry_id,line_number,account_code,direction,amount_minor) values (o,c,e,1,'401','credit',9007199254740993),(o,c,e,2,'601','debit',9007199254740992);
 execute 'set local role authenticated';
 select * into r from public.fimaac_check_entry_draft(e);
 if r.balanced or r.credit_minor <> '9007199254740993' or r.debit_minor <> '9007199254740992' then raise exception 'Écart ou précision incorrecte'; end if;
 execute 'reset role';
 insert into public.fimaac_entry_draft_lines(organization_id,company_id,entry_id,line_number,account_code,direction,amount_minor) values(o,c,e,3,'601','debit',1);
 execute 'set local role authenticated';
 select * into r from public.fimaac_check_entry_draft(e);
 if not r.balanced or r.line_count <> 3 then raise exception 'Brouillon équilibré rejeté'; end if;
 execute 'reset role';
 delete from public.fimaac_company_access where organization_id=o and company_id=c and user_id=u;
 execute 'set local role authenticated';
 if exists(select 1 from public.fimaac_check_entry_draft(e)) then raise exception 'Contrôle autorisé après retrait du dossier'; end if;
 perform set_config('request.jwt.claim.sub',v::text,true);
 if not exists(select 1 from public.fimaac_entry_drafts where id=e) then raise exception 'Le lecteur attribué doit voir le brouillon'; end if;
 if exists(select 1 from public.fimaac_check_entry_draft(e)) then raise exception 'Lecteur non autorisé'; end if;
 perform set_config('request.jwt.claim.sub',x::text,true);
 if exists(select 1 from public.fimaac_check_entry_draft(e)) then raise exception 'Utilisateur externe non autorisé'; end if;
 if has_function_privilege('anon','public.fimaac_check_entry_draft(uuid)','execute') then raise exception 'Exécution anonyme autorisée'; end if;
 execute 'reset role';
end $$;
rollback;
