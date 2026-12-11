-- Exécuter sur un projet de test ou une base vide. Données synthétiques annulées.
begin;
do $$
declare u1 uuid := gen_random_uuid(); u2 uuid := gen_random_uuid(); o1 uuid := gen_random_uuid(); o2 uuid := gen_random_uuid(); c1 uuid := gen_random_uuid(); c2 uuid := gen_random_uuid(); j1 uuid := gen_random_uuid(); j2 uuid := gen_random_uuid(); e1 uuid := gen_random_uuid(); e2 uuid := gen_random_uuid(); rejected boolean;
begin
 insert into auth.users(id,email,email_confirmed_at) values (u1,u1::text || '@example.invalid',now()),(u2,u2::text || '@example.invalid',now());
 insert into public.fimaac_organizations (id,name,country_code) values (o1,'Test A','TG'),(o2,'Test B','TG');
 insert into public.fimaac_memberships (organization_id,user_id,role) values (o1,u1,'owner'),(o2,u2,'owner');
 insert into public.fimaac_companies (id,organization_id,name,country_code,currency_code) values (c1,o1,'Test A','TG','XOF'),(c2,o2,'Test B','TG','XOF');
 insert into public.fimaac_journals (id,organization_id,company_id,code,name) values (j1,o1,c1,'AC','Achats'),(j2,o2,c2,'AC','Achats');
 insert into public.fimaac_entry_drafts (id,organization_id,company_id,journal_id,entry_date,label,created_by) values (e1,o1,c1,j1,current_date,'Test A',u1),(e2,o2,c2,j2,current_date,'Test B',u2);
 insert into public.fimaac_entry_draft_lines (organization_id,company_id,entry_id,line_number,account_code,direction,amount_minor) values (o1,c1,e1,1,'401','credit',100),(o2,c2,e2,1,'401','credit',200);
 rejected := false; begin insert into public.fimaac_entry_drafts (organization_id,company_id,journal_id,entry_date,label,created_by) values (o1,c1,j2,current_date,'Mauvais journal',u1); exception when foreign_key_violation then rejected := true; end; if not rejected then raise exception 'Journal externe accepté'; end if;
 rejected := false; begin insert into public.fimaac_entry_draft_lines (organization_id,company_id,entry_id,line_number,account_code,direction,amount_minor) values (o1,c1,e1,2,'401','debit',0); exception when check_violation then rejected := true; end; if not rejected then raise exception 'Montant nul accepté'; end if;
 perform set_config('request.jwt.claim.sub',u1::text,true); execute 'set local role authenticated';
 if not exists (select 1 from public.fimaac_entry_drafts where id=e1) or exists (select 1 from public.fimaac_entry_drafts where id=e2) then raise exception 'Isolation brouillons échouée'; end if;
 if (select count(*) from public.fimaac_entry_draft_lines where entry_id in (e1,e2)) <> 1 or exists (select 1 from public.fimaac_journals where id=j2) then raise exception 'Isolation lignes ou journaux échouée'; end if;
 if has_table_privilege('authenticated','public.fimaac_entry_drafts','insert') or has_table_privilege('anon','public.fimaac_entry_drafts','select') then raise exception 'Privilèges excessifs'; end if;
 execute 'reset role';
end $$;
rollback;
