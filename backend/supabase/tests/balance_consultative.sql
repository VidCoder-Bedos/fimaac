begin;
grant execute on function public.fimaac_create_period(uuid,date,date),public.fimaac_review_draft(uuid),public.fimaac_post_draft(uuid,uuid,uuid,text,boolean),public.fimaac_reverse_entry(uuid,uuid,date,text,uuid,boolean),public.fimaac_trial_balance(uuid,date,date) to authenticated;
do $$
declare u uuid:=gen_random_uuid(); v uuid:=gen_random_uuid(); org uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); c2 uuid:=gen_random_uuid(); j uuid:=gen_random_uuid(); d uuid:=gen_random_uuid(); d2 uuid:=gen_random_uuid(); p uuid; source uuid; h text; n integer; montant text; refus boolean; k integer; extra uuid;
begin
 insert into auth.users(id,email,email_confirmed_at) values(u,u::text||'@example.invalid',now()),(v,v::text||'@example.invalid',now());
 insert into public.fimaac_organizations(id,name,country_code) values(org,'Test','TG');
 insert into public.fimaac_memberships(organization_id,user_id,role) values(org,u,'owner'),(org,v,'accountant');
 insert into public.fimaac_companies(id,organization_id,name,country_code,currency_code) values(c,org,'Test','TG','XOF'),(c2,org,'Autre','TG','XOF');
 insert into public.fimaac_chart_accounts(organization_id,company_id,code,label,created_by) values(org,c,'401','Fournisseurs',u),(org,c,'601','Achats',u),(org,c,'602','Autres achats',u);
 insert into public.fimaac_journals(id,organization_id,company_id,code,name) values(j,org,c,'AC','Achats');
 insert into public.fimaac_entry_drafts(id,organization_id,company_id,journal_id,entry_date,label,created_by) values(d,org,c,j,'2026-01-01','Test',u),(d2,org,c,j,'2026-01-02','Test 2',u);
 insert into public.fimaac_entry_draft_lines(organization_id,company_id,entry_id,line_number,account_code,direction,amount_minor) values(org,c,d,1,'401','credit',9223372036854775807),(org,c,d,2,'601','debit',9223372036854775807),(org,c,d2,1,'401','credit',9223372036854775807),(org,c,d2,2,'601','debit',9223372036854775807);
 perform set_config('request.jwt.claim.sub',u::text,true); execute 'set local role authenticated';
 p:=public.fimaac_create_period(c,'2026-01-01','2026-12-31'); select digest into h from public.fimaac_review_draft(d);
 source:=public.fimaac_post_draft(d,p,gen_random_uuid(),h,true); select digest into h from public.fimaac_review_draft(d2); perform public.fimaac_post_draft(d2,p,gen_random_uuid(),h,true);
 select net_debit_minor into montant from public.fimaac_trial_balance(c,'2026-01-01','2026-01-02') where account_code='401';
 if montant is distinct from '-18446744073709551614' then raise exception 'Somme exacte incorrecte'; end if;
 select debit_minor into montant from public.fimaac_trial_balance(c,'2026-01-01','2026-01-01') where account_code='601';
 if montant is distinct from '9223372036854775807' then raise exception 'Filtrage dates incorrect'; end if;
 perform public.fimaac_reverse_entry(source,p,'2026-01-03','Erreur',gen_random_uuid(),true);
 select net_debit_minor into montant from public.fimaac_trial_balance(c,'2026-01-01','2026-01-03') where account_code='401';
 if montant is distinct from '-9223372036854775807' then raise exception 'Contrepassation absente'; end if;
 select count(*) into n from public.fimaac_trial_balance(c2,'2026-01-01','2026-12-31'); if n<>0 then raise exception 'Dossier vide non vide'; end if;
 refus:=false; begin perform public.fimaac_trial_balance(c,'2026-02-01','2026-01-01'); exception when invalid_parameter_value then refus:=true; end; if not refus then raise exception 'Période invalide acceptée'; end if;
 perform set_config('request.jwt.claim.sub',v::text,true); refus:=false; begin perform public.fimaac_trial_balance(c,'2026-01-01','2026-12-31'); exception when insufficient_privilege then refus:=true; end; if not refus then raise exception 'Dossier non attribué'; end if;
 execute 'reset role'; insert into public.fimaac_company_access(organization_id,company_id,user_id) values(org,c,v);
 execute 'set local role authenticated'; select count(*) into n from public.fimaac_trial_balance(c,'2026-01-01','2026-12-31'); if n<>2 then raise exception 'Attribution ignorée'; end if;
 execute 'reset role'; delete from public.fimaac_company_access where organization_id=org and company_id=c and user_id=v;
 execute 'set local role authenticated'; refus:=false; begin perform public.fimaac_trial_balance(c,'2026-01-01','2026-12-31'); exception when insufficient_privilege then refus:=true; end; if not refus then raise exception 'Révocation ignorée'; end if;
 execute 'reset role'; insert into auth.mfa_factors(id,user_id,factor_type,status,created_at,updated_at) values(gen_random_uuid(),u,'totp','verified',now(),now());
 perform set_config('request.jwt.claim.sub',u::text,true); execute 'set local role authenticated'; refus:=false; begin perform public.fimaac_trial_balance(c,'2026-01-01','2026-12-31'); exception when insufficient_privilege then refus:=true; end; if not refus then raise exception 'MFA ignoré'; end if;
 perform set_config('request.jwt.claims','{"aal":"aal2"}',true); select count(*) into n from public.fimaac_trial_balance(c,'2026-01-01','2026-12-31'); if n<>2 then raise exception 'MFA incorrect'; end if;
 execute 'reset role';
 -- 11 écritures équilibrées et scellées avec plus de 1 000 comptes.
 insert into public.fimaac_chart_accounts(organization_id,company_id,code,label,created_by) values(org,c,'Z-PIVOT','Pivot',u);
 for k in 1..11 loop
   extra:=gen_random_uuid();
   insert into public.fimaac_chart_accounts(organization_id,company_id,code,label,created_by) select org,c,'T'||((k-1)*99+g)::text,'Test',u from generate_series(1,99) g;
   insert into public.fimaac_entry_drafts(id,organization_id,company_id,journal_id,entry_date,label,created_by) values(extra,org,c,j,'2026-01-04','Lot synthétique',u);
   insert into public.fimaac_entry_draft_lines(organization_id,company_id,entry_id,line_number,account_code,direction,amount_minor)
   select org,c,extra,g,'T'||((k-1)*99+g)::text,'debit',1 from generate_series(1,99) g;
   insert into public.fimaac_entry_draft_lines(organization_id,company_id,entry_id,line_number,account_code,direction,amount_minor) values(org,c,extra,100,'Z-PIVOT','credit',99);
   execute 'set local role authenticated'; select digest into h from public.fimaac_review_draft(extra);
   perform public.fimaac_post_draft(extra,p,gen_random_uuid(),h,true); execute 'reset role';
 end loop;
 execute 'set local role authenticated'; refus:=false; begin perform public.fimaac_trial_balance(c,'2026-01-01','2026-12-31'); exception when program_limit_exceeded then refus:=true; end; if not refus then raise exception 'Limite ignorée'; end if;
 execute 'reset role';
 if has_function_privilege('anon','public.fimaac_trial_balance(uuid,date,date)','execute') then raise exception 'Fonction exposée'; end if;
end $$;
set constraints fimaac_require_sealed_entry immediate;
rollback;
