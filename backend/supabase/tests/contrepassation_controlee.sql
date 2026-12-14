-- Scénario synthétique uniquement ; aucune écriture conservée.
begin;
grant execute on function public.fimaac_create_period(uuid,date,date),public.fimaac_close_period(uuid),public.fimaac_review_draft(uuid),public.fimaac_post_draft(uuid,uuid,uuid,text,boolean),public.fimaac_reverse_entry(uuid,uuid,date,text,uuid,boolean) to authenticated;
do $$
declare u uuid:=gen_random_uuid(); v uuid:=gen_random_uuid(); org uuid:=gen_random_uuid(); company uuid:=gen_random_uuid(); journal uuid:=gen_random_uuid(); draft uuid:=gen_random_uuid(); p1 uuid; p2 uuid; source uuid; correction uuid; request uuid:=gen_random_uuid(); digest text; refused boolean;
begin
 insert into auth.users(id,email,email_confirmed_at) values(u,u::text||'@example.invalid',now()),(v,v::text||'@example.invalid',now());
 insert into public.fimaac_organizations(id,name,country_code) values(org,'Test','TG');
 insert into public.fimaac_memberships(organization_id,user_id,role) values(org,u,'owner'),(org,v,'accountant');
 insert into public.fimaac_companies(id,organization_id,name,country_code,currency_code) values(company,org,'Test','TG','XOF');
 insert into public.fimaac_chart_accounts(organization_id,company_id,code,label,created_by) values(org,company,'401','Fournisseurs',u),(org,company,'601','Achats',u),(org,company,'602','Autres achats',u);
 insert into public.fimaac_journals(id,organization_id,company_id,code,name) values(journal,org,company,'AC','Achats');
 insert into public.fimaac_entry_drafts(id,organization_id,company_id,journal_id,entry_date,label,created_by) values(draft,org,company,journal,'2026-05-01','Test',u);
 insert into public.fimaac_entry_draft_lines(organization_id,company_id,entry_id,line_number,account_code,direction,amount_minor) values(org,company,draft,1,'401','credit',9223372036854775807),(org,company,draft,2,'601','debit',9223372036854775807);
 perform set_config('request.jwt.claim.sub',u::text,true); execute 'set local role authenticated';
 p1:=public.fimaac_create_period(company,'2026-01-01','2026-12-31'); p2:=public.fimaac_create_period(company,'2027-01-01','2027-12-31');
 select r.digest into digest from public.fimaac_review_draft(draft) r;
 source:=public.fimaac_post_draft(draft,p1,gen_random_uuid(),digest,true);
 refused:=false; begin perform public.fimaac_reverse_entry(source,p1,'2026-01-01','Erreur',request,true); exception when invalid_parameter_value then refused:=true; end; if not refused then raise exception 'Correction antérieure acceptée'; end if;
 if not public.fimaac_close_period(p1) then raise exception 'Clôture impossible'; end if;
 refused:=false; begin perform public.fimaac_reverse_entry(source,p1,'2026-08-01','Erreur',request,true); exception when invalid_parameter_value then refused:=true; end; if not refused then raise exception 'Période close acceptée'; end if;
 refused:=false; begin perform public.fimaac_reverse_entry(source,p2,'2027-01-01','Erreur',request,false); exception when invalid_parameter_value then refused:=true; end; if not refused then raise exception 'Consentement absent accepté'; end if;
 refused:=false; begin perform public.fimaac_reverse_entry(source,p2,'2026-12-31','Erreur',request,true); exception when invalid_parameter_value then refused:=true; end; if not refused then raise exception 'Date hors période acceptée'; end if;
 correction:=public.fimaac_reverse_entry(source,p2,'2027-01-01','  Erreur  ',request,true);
 if correction<>public.fimaac_reverse_entry(source,p2,'2027-01-01','Erreur',request,true) then raise exception 'Rejeu incorrect'; end if;
 refused:=false; begin perform public.fimaac_reverse_entry(source,p2,'2027-01-01','Autre',request,true); exception when invalid_parameter_value then refused:=true; end; if not refused then raise exception 'Demande différente acceptée'; end if;
 refused:=false; begin perform public.fimaac_reverse_entry(source,p2,'2027-01-01','Erreur',gen_random_uuid(),true); exception when invalid_parameter_value then refused:=true; end; if not refused then raise exception 'Doublon accepté'; end if;
 refused:=false; begin perform public.fimaac_reverse_entry(correction,p2,'2027-01-01','Erreur',gen_random_uuid(),true); exception when invalid_parameter_value then refused:=true; end; if not refused then raise exception 'Contrepassation de contrepassation acceptée'; end if;
 -- Une clé de contrepassation ne doit pas être reconnue comme une comptabilisation du brouillon.
 refused:=false; begin perform public.fimaac_post_draft(draft,p2,request,digest,true); exception when invalid_parameter_value then refused:=true; end; if not refused then raise exception 'Clé de nature différente acceptée'; end if;
 execute 'reset role';
 if (select count(*) from public.fimaac_posted_entries where id in(source,correction))<>2 or (select reversal_of from public.fimaac_posted_entries where id=correction)<>source or (select reversal_reason from public.fimaac_posted_entries where id=correction)<>'Erreur' then raise exception 'Traçabilité incorrecte'; end if;
 if (select entry_number from public.fimaac_posted_entries where id=source)<>1 or (select entry_number from public.fimaac_posted_entries where id=correction)<>1 then raise exception 'Numérotation incorrecte'; end if;
 if exists(select 1 from public.fimaac_posted_lines s full join public.fimaac_posted_lines r on r.entry_id=correction and s.line_number=r.line_number where s.entry_id=source and (r.id is null or r.account_code<>s.account_code or r.amount_minor<>s.amount_minor or r.direction=s.direction)) then raise exception 'Lignes inverses incorrectes'; end if;
 refused:=false; begin update public.fimaac_posted_entries set label='modifié' where id=correction; exception when insufficient_privilege then refused:=true; end; if not refused then raise exception 'Correction mutable'; end if;
 perform set_config('request.jwt.claim.sub',v::text,true); execute 'set local role authenticated';
 refused:=false; begin perform public.fimaac_reverse_entry(source,p2,'2027-01-01','Erreur',request,true); exception when insufficient_privilege then refused:=true; end; if not refused then raise exception 'Accès non attribué'; end if;
 execute 'reset role'; insert into public.fimaac_company_access(organization_id,company_id,user_id) values(org,company,v);
 execute 'set local role authenticated'; refused:=false; begin perform public.fimaac_reverse_entry(source,p2,'2027-01-01','Erreur',request,true); exception when invalid_parameter_value then refused:=true; end; if not refused then raise exception 'Doublon autre acteur accepté'; end if;
 execute 'reset role'; delete from public.fimaac_company_access where organization_id=org and company_id=company and user_id=v;
 execute 'set local role authenticated'; refused:=false; begin perform public.fimaac_reverse_entry(source,p2,'2027-01-01','Erreur',gen_random_uuid(),true); exception when insufficient_privilege then refused:=true; end; if not refused then raise exception 'Révocation ignorée'; end if;
 execute 'reset role'; insert into auth.mfa_factors(id,user_id,factor_type,status,created_at,updated_at) values(gen_random_uuid(),u,'totp','verified',now(),now());
 perform set_config('request.jwt.claim.sub',u::text,true); execute 'set local role authenticated'; refused:=false; begin perform public.fimaac_reverse_entry(source,p2,'2027-01-01','Erreur',request,true); exception when insufficient_privilege then refused:=true; end; if not refused then raise exception 'Rejeu sans MFA accepté'; end if;
 perform set_config('request.jwt.claims','{"aal":"aal2"}',true); if correction<>public.fimaac_reverse_entry(source,p2,'2027-01-01','Erreur',request,true) then raise exception 'Rejeu MFA incorrect'; end if;
 execute 'reset role';
 if has_function_privilege('anon','public.fimaac_reverse_entry(uuid,uuid,date,text,uuid,boolean)','execute') then raise exception 'Fonction anonyme accessible'; end if;
end $$;
set constraints fimaac_require_sealed_entry immediate;
rollback;
