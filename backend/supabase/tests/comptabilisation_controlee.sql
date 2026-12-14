-- Comptabilisation synthétique en transaction annulée ; droits temporaires.
begin;
grant execute on function public.fimaac_create_period(uuid,date,date),public.fimaac_close_period(uuid),public.fimaac_review_draft(uuid),public.fimaac_post_draft(uuid,uuid,uuid,text,boolean) to authenticated;
do $$
declare u uuid:=gen_random_uuid(); v uuid:=gen_random_uuid(); org uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); j uuid:=gen_random_uuid(); d uuid:=gen_random_uuid(); d2 uuid:=gen_random_uuid(); p uuid; posted uuid; req uuid:=gen_random_uuid(); h text; changed text; refused boolean;
begin
 insert into auth.users(id,email,email_confirmed_at) values(u,u::text||'@example.invalid',now()),(v,v::text||'@example.invalid',now());
 insert into public.fimaac_organizations(id,name,country_code) values(org,'Test','TG');
 insert into public.fimaac_memberships(organization_id,user_id,role) values(org,u,'owner'),(org,v,'accountant');
 insert into public.fimaac_companies(id,organization_id,name,country_code,currency_code) values(c,org,'Test','TG','XOF');
 insert into public.fimaac_chart_accounts(organization_id,company_id,code,label,created_by) values(org,c,'401','Fournisseurs',u),(org,c,'601','Achats',u),(org,c,'602','Autres achats',u);
 insert into public.fimaac_journals(id,organization_id,company_id,code,name) values(j,org,c,'AC','Achats');
 insert into public.fimaac_entry_drafts(id,organization_id,company_id,journal_id,entry_date,label,created_by) values(d,org,c,j,'2026-05-01','Facture',u),(d2,org,c,j,'2026-05-02','Autre',u);
 insert into public.fimaac_entry_draft_lines(organization_id,company_id,entry_id,line_number,account_code,direction,amount_minor) values(org,c,d,1,'401','credit',9223372036854775807),(org,c,d,2,'601','debit',9223372036854775807),(org,c,d2,1,'401','credit',10),(org,c,d2,2,'601','debit',9);
 perform set_config('request.jwt.claim.sub',u::text,true); execute 'set local role authenticated';
 p:=public.fimaac_create_period(c,'2026-01-01','2026-12-31');
 refused:=false; begin perform public.fimaac_create_period(c,'2026-12-31','2027-12-31'); exception when invalid_parameter_value then refused:=true; end; if not refused then raise exception 'Période chevauchante acceptée'; end if;
 select digest into h from public.fimaac_review_draft(d);
 if not (select balanced from public.fimaac_review_draft(d)) or (select credit_minor from public.fimaac_review_draft(d))<>'9223372036854775807' then raise exception 'Contrôle exact incorrect'; end if;
 refused:=false; begin perform public.fimaac_post_draft(d,p,req,h,false); exception when invalid_parameter_value then refused:=true; end; if not refused then raise exception 'Validation absente acceptée'; end if;
 select digest into changed from public.fimaac_review_draft(d2);
 refused:=false; begin perform public.fimaac_post_draft(d2,p,gen_random_uuid(),changed,true); exception when invalid_parameter_value then refused:=true; end; if not refused then raise exception 'Déséquilibre accepté'; end if;
 execute 'reset role'; update public.fimaac_entry_draft_lines set account_code='602' where entry_id=d and line_number=2; execute 'set local role authenticated';
 refused:=false; begin perform public.fimaac_post_draft(d,p,req,h,true); exception when invalid_parameter_value then refused:=true; end; if not refused then raise exception 'Contrôle périmé accepté'; end if;
 select digest into h from public.fimaac_review_draft(d); posted:=public.fimaac_post_draft(d,p,req,h,true);
 if posted<>public.fimaac_post_draft(d,p,req,h,true) then raise exception 'Rejeu non idempotent'; end if;
 refused:=false; begin perform public.fimaac_post_draft(d,p,gen_random_uuid(),h,true); exception when invalid_parameter_value then refused:=true; end; if not refused then raise exception 'Doublon accepté'; end if;
 refused:=false; begin perform public.fimaac_post_draft(d2,p,req,changed,true); exception when invalid_parameter_value then refused:=true; end; if not refused then raise exception 'Clé réutilisée acceptée'; end if;
 execute 'reset role';
 if (select count(*) from public.fimaac_posted_lines where entry_id=posted)<>2 or (select entry_number from public.fimaac_posted_entries where id=posted)<>1 then raise exception 'Copie comptable incorrecte'; end if;
 refused:=false; begin update public.fimaac_entry_draft_lines set amount_minor=10 where entry_id=d; exception when insufficient_privilege then refused:=true; end; if not refused then raise exception 'Ligne comptabilisée modifiée'; end if;
 refused:=false; begin update public.fimaac_entry_drafts set label='altéré' where id=d; exception when insufficient_privilege then refused:=true; end; if not refused then raise exception 'Brouillon comptabilisé modifié'; end if;
 refused:=false; begin delete from public.fimaac_posted_lines where entry_id=posted; exception when insufficient_privilege then refused:=true; end; if not refused then raise exception 'Écriture modifiée'; end if;
 refused:=false; begin insert into public.fimaac_posted_lines(organization_id,company_id,entry_id,line_number,account_code,account_label,direction,amount_minor) values(org,c,posted,3,'999','Test','debit',1); exception when insufficient_privilege then refused:=true; end; if not refused then raise exception 'Ajout à une écriture scellée accepté'; end if;
 -- Une transaction ne peut pas conserver un en-tête non scellé sans lignes.
 refused:=false; begin
   insert into public.fimaac_posted_entries(organization_id,company_id,period_id,journal_id,draft_id,request_id,approved_by,draft_digest,entry_number,entry_date,label) values(org,c,p,j,d2,gen_random_uuid(),u,repeat('a',64),99,'2026-05-02','Incomplet');
   execute 'set constraints fimaac_require_sealed_entry immediate';
 exception when check_violation then refused:=true; end; if not refused then raise exception 'Écriture incomplète acceptée'; end if;
 execute 'set local role authenticated'; if not public.fimaac_close_period(p) then raise exception 'Clôture refusée'; end if;
 if public.fimaac_close_period(p) then raise exception 'Clôture répétée incorrecte'; end if;
 refused:=false; begin perform public.fimaac_post_draft(d2,p,gen_random_uuid(),changed,true); exception when invalid_parameter_value then refused:=true; end; if not refused then raise exception 'Période close acceptée'; end if;
 -- Le rejeu d'une opération déjà confirmée ne crée rien même après clôture.
 if posted<>public.fimaac_post_draft(d,p,req,h,true) then raise exception 'Rejeu après clôture incorrect'; end if;
 perform set_config('request.jwt.claim.sub',v::text,true);
 refused:=false; begin perform public.fimaac_review_draft(d); exception when insufficient_privilege then refused:=true; end; if not refused then raise exception 'Accès non attribué'; end if;
 execute 'reset role';
 insert into public.fimaac_company_access(organization_id,company_id,user_id) values(org,c,v);
 execute 'set local role authenticated';
 if (select digest from public.fimaac_review_draft(d))<>h then raise exception 'Attribution non reconnue'; end if;
 refused:=false; begin perform public.fimaac_create_period(c,'2027-01-01','2027-12-31'); exception when insufficient_privilege then refused:=true; end; if not refused then raise exception 'Comptable admin période'; end if;
 execute 'reset role'; delete from public.fimaac_company_access where organization_id=org and company_id=c and user_id=v;
 execute 'set local role authenticated'; refused:=false; begin perform public.fimaac_review_draft(d); exception when insufficient_privilege then refused:=true; end; if not refused then raise exception 'Révocation ignorée'; end if;
 execute 'reset role';
 insert into auth.mfa_factors(id,user_id,factor_type,status,created_at,updated_at) values(gen_random_uuid(),u,'totp','verified',now(),now());
 perform set_config('request.jwt.claim.sub',u::text,true); execute 'set local role authenticated';
 refused:=false; begin perform public.fimaac_post_draft(d,p,req,h,true); exception when insufficient_privilege then refused:=true; end; if not refused then raise exception 'Rejeu sans MFA accepté'; end if;
 perform set_config('request.jwt.claims','{"aal":"aal2"}',true); if posted<>public.fimaac_post_draft(d,p,req,h,true) then raise exception 'Rejeu MFA incorrect'; end if;
 execute 'reset role'; update auth.users set banned_until=now()+interval '1 hour' where id=u;
 execute 'set local role authenticated'; refused:=false; begin perform public.fimaac_post_draft(d,p,req,h,true); exception when insufficient_privilege then refused:=true; end; if not refused then raise exception 'Rejeu compte banni accepté'; end if;
 execute 'reset role';
 if has_function_privilege('anon','public.fimaac_post_draft(uuid,uuid,uuid,text,boolean)','execute') then raise exception 'Validation anonyme accessible'; end if;
end $$;
set constraints fimaac_require_sealed_entry immediate;
rollback;
