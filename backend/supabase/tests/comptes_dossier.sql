-- Référentiel synthétique en transaction annulée, aucune donnée préchargée.
begin;
grant execute on function public.fimaac_create_period(uuid,date,date),public.fimaac_review_draft(uuid),public.fimaac_post_draft(uuid,uuid,uuid,text,boolean),public.fimaac_reverse_entry(uuid,uuid,date,text,uuid,boolean),public.fimaac_create_chart_account_once(uuid,uuid,text,text),public.fimaac_deactivate_chart_account(uuid,text),public.fimaac_list_chart_accounts(uuid,text,integer) to authenticated;
do $$
declare u uuid:=gen_random_uuid(); v uuid:=gen_random_uuid(); org uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); c2 uuid:=gen_random_uuid(); j uuid:=gen_random_uuid(); d uuid:=gen_random_uuid(); d2 uuid:=gen_random_uuid(); p uuid; a uuid; req uuid:=gen_random_uuid(); source uuid; correction uuid; h text; refused boolean;
begin
 insert into auth.users(id,email,email_confirmed_at) values(u,u::text||'@example.invalid',now()),(v,v::text||'@example.invalid',now());
 insert into public.fimaac_organizations(id,name,country_code) values(org,'Test','TG');
 insert into public.fimaac_memberships(organization_id,user_id,role) values(org,u,'owner'),(org,v,'accountant');
 insert into public.fimaac_companies(id,organization_id,name,country_code,currency_code) values(c,org,'Test','TG','XOF'),(c2,org,'Autre','TG','XOF');
 insert into public.fimaac_company_access(organization_id,company_id,user_id) values(org,c,v);
 insert into public.fimaac_journals(id,organization_id,company_id,code,name) values(j,org,c,'AC','Achats');
 insert into public.fimaac_entry_drafts(id,organization_id,company_id,journal_id,entry_date,label,created_by) values(d,org,c,j,'2026-05-01','Test',u),(d2,org,c,j,'2026-05-02','Autre',u);
 insert into public.fimaac_entry_draft_lines(organization_id,company_id,entry_id,line_number,account_code,direction,amount_minor) values(org,c,d,1,'401','credit',100),(org,c,d,2,'601','debit',100),(org,c,d2,1,'401','credit',100),(org,c,d2,2,'601','debit',100);
 perform set_config('request.jwt.claim.sub',u::text,true); execute 'set local role authenticated';
 p:=public.fimaac_create_period(c,'2026-01-01','2026-12-31');
 a:=public.fimaac_create_chart_account_once(c,req,' 401 ',' Fournisseurs ');
 if a<>public.fimaac_create_chart_account_once(c,req,'401','Fournisseurs') then raise exception 'Rejeu incorrect'; end if;
 refused:=false; begin perform public.fimaac_create_chart_account_once(c,req,'401','Autre'); exception when invalid_parameter_value then refused:=true; end; if not refused then raise exception 'Clé réutilisée'; end if;
 refused:=false; begin perform public.fimaac_create_chart_account_once(c,gen_random_uuid(),E'6\n01','Test'); exception when invalid_parameter_value then refused:=true; end; if not refused then raise exception 'Contrôle de code absent'; end if;
 select digest into h from public.fimaac_review_draft(d);
 refused:=false; begin perform public.fimaac_post_draft(d,p,gen_random_uuid(),h,true); exception when invalid_parameter_value then refused:=true; end; if not refused then raise exception 'Compte absent accepté'; end if;
 perform public.fimaac_create_chart_account_once(c,gen_random_uuid(),'601','Achats');
 if (select count(*) from public.fimaac_list_chart_accounts(c,'',1))<>1 or (select code from public.fimaac_list_chart_accounts(c,'401',1)) is distinct from '601' then raise exception 'Pagination incorrecte'; end if;
 if (select count(*) from public.fimaac_list_chart_accounts(c2,'',25))<>0 then raise exception 'Autre dossier contaminé'; end if;
 source:=public.fimaac_post_draft(d,p,gen_random_uuid(),h,true);
 if not public.fimaac_deactivate_chart_account(c,'401') then raise exception 'Désactivation refusée'; end if;
 if public.fimaac_deactivate_chart_account(c,'401') then raise exception 'Désactivation répétée incorrecte'; end if;
 if a<>public.fimaac_create_chart_account_once(c,req,'401','Fournisseurs') then raise exception 'Rejeu après désactivation incorrect'; end if;
 select digest into h from public.fimaac_review_draft(d2);
 refused:=false; begin perform public.fimaac_post_draft(d2,p,gen_random_uuid(),h,true); exception when invalid_parameter_value then refused:=true; end; if not refused then raise exception 'Compte désactivé accepté'; end if;
 -- Une contrepassation inverse l'historique même si le compte est désactivé.
 correction:=public.fimaac_reverse_entry(source,p,'2026-05-03','Correction',gen_random_uuid(),true);
 execute 'reset role';
 if (select account_label from public.fimaac_posted_lines where entry_id=source and account_code='401') is distinct from 'Fournisseurs'
  or (select account_label from public.fimaac_posted_lines where entry_id=correction and account_code='401') is distinct from 'Fournisseurs' then raise exception 'Libellé historique perdu'; end if;
 refused:=false; begin update public.fimaac_chart_accounts set label='Modifié' where id=a; exception when insufficient_privilege then refused:=true; end; if not refused then raise exception 'Libellé modifié'; end if;
 refused:=false; begin delete from public.fimaac_chart_accounts where id=a; exception when insufficient_privilege then refused:=true; end; if not refused then raise exception 'Compte supprimé'; end if;
 refused:=false; begin update public.fimaac_chart_accounts set active=true,deactivated_by=null,deactivated_at=null where id=a; exception when insufficient_privilege then refused:=true; end; if not refused then raise exception 'Réactivation silencieuse'; end if;
 perform set_config('request.jwt.claim.sub',v::text,true); execute 'set local role authenticated';
 if (select count(*) from public.fimaac_list_chart_accounts(c,'',25))<>2 then raise exception 'Liste comptable attribué absente'; end if;
 refused:=false; begin perform public.fimaac_create_chart_account_once(c,gen_random_uuid(),'700','Ventes'); exception when insufficient_privilege then refused:=true; end; if not refused then raise exception 'Création comptable acceptée'; end if;
 refused:=false; begin perform public.fimaac_deactivate_chart_account(c,'601'); exception when insufficient_privilege then refused:=true; end; if not refused then raise exception 'Désactivation comptable acceptée'; end if;
 execute 'reset role'; perform set_config('request.jwt.claim.sub',u::text,true);
 insert into auth.mfa_factors(id,user_id,factor_type,status,created_at,updated_at) values(gen_random_uuid(),u,'totp','verified',now(),now()); execute 'set local role authenticated';
 refused:=false; begin perform public.fimaac_create_chart_account_once(c,req,'401','Fournisseurs'); exception when insufficient_privilege then refused:=true; end; if not refused then raise exception 'Rejeu MFA absent accepté'; end if;
 perform set_config('request.jwt.claims','{"aal":"aal2"}',true); if a<>public.fimaac_create_chart_account_once(c,req,'401','Fournisseurs') then raise exception 'Rejeu MFA incorrect'; end if;
 execute 'reset role';
 -- Plafond acteur sur heure glissante, sans créer 198 comptes supplémentaires.
 insert into public.fimaac_chart_account_requests(actor_id,request_id,account_id,payload_hash) select u,gen_random_uuid(),a,sha256('test'::bytea) from generate_series(1,198);
 execute 'set local role authenticated'; refused:=false; begin perform public.fimaac_create_chart_account_once(c,gen_random_uuid(),'700','Ventes'); exception when raise_exception then refused:=true; end; if not refused then raise exception 'Quota acteur absent'; end if;
 execute 'reset role';
 if has_function_privilege('anon','public.fimaac_create_chart_account_once(uuid,uuid,text,text)','execute') or has_table_privilege('authenticated','public.fimaac_chart_accounts','SELECT') then raise exception 'Référentiel exposé'; end if;
end $$;
set constraints fimaac_require_sealed_entry immediate;
rollback;
