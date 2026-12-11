-- Base de test ou projet vide seulement : droits et données annulés.
begin;
grant execute on function public.fimaac_create_entry_draft_once(uuid,uuid,date,text,jsonb) to authenticated;
do $$
declare u uuid:=gen_random_uuid(); outsider uuid:=gen_random_uuid(); o uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); j uuid:=gen_random_uuid(); k uuid:=gen_random_uuid(); e uuid; again uuid; denied boolean; lines jsonb:='[{"account_code":"601","direction":"debit","amount_minor":"100"},{"account_code":"401","direction":"credit","amount_minor":"100"}]'::jsonb;
begin
 insert into auth.users(id,email,email_confirmed_at) values(u,u::text||'@example.invalid',now()),(outsider,outsider::text||'@example.invalid',now());
 insert into public.fimaac_organizations(id,name,country_code) values(o,'Test','TG');
 insert into public.fimaac_memberships(organization_id,user_id,role) values(o,u,'accountant');
 insert into public.fimaac_companies(id,organization_id,name,country_code,currency_code) values(c,o,'Test','TG','XOF');
 insert into public.fimaac_company_access(organization_id,company_id,user_id) values(o,c,u);
 insert into public.fimaac_journals(id,organization_id,company_id,code,name) values(j,o,c,'AC','Achats');
 perform set_config('request.jwt.claim.sub',u::text,true); execute 'set local role authenticated';
 e:=public.fimaac_create_entry_draft_once(k,j,current_date,'Test',lines);
 again:=public.fimaac_create_entry_draft_once(k,j,current_date,'Test',lines);
 if e<>again then raise exception 'Rejeu non idempotent'; end if;
 denied:=false; begin perform public.fimaac_create_entry_draft_once(k,j,current_date,'Autre',lines); exception when invalid_parameter_value then denied:=true; end; if not denied then raise exception 'Clé réutilisée avec contenu différent'; end if;
 denied:=false; begin perform public.fimaac_create_entry_draft_once(gen_random_uuid(),j,current_date,'Erreur','[{"account_code":"401","direction":"debit","amount_minor":"0"}]'::jsonb); exception when invalid_parameter_value then denied:=true; end; if not denied then raise exception 'Ligne invalide acceptée'; end if;
 execute 'reset role';
 if (select count(*) from public.fimaac_entry_drafts where organization_id=o)<>1 or (select count(*) from public.fimaac_draft_requests where actor_id=u)<>1 or (select count(*) from public.fimaac_security_events where actor_id=u and event_type='draft_created')<>1 then raise exception 'Duplication ou atomicité incorrecte'; end if;
 insert into auth.mfa_factors(id,user_id,factor_type,status,created_at,updated_at) values(gen_random_uuid(),u,'totp','verified',now(),now());
 perform set_config('request.jwt.claims','{"aal":"aal1"}',true); execute 'set local role authenticated';
 denied:=false; begin perform public.fimaac_create_entry_draft_once(k,j,current_date,'Test',lines); exception when insufficient_privilege then denied:=true; end; if not denied then raise exception 'Rejeu sans MFA autorisé'; end if;
 perform set_config('request.jwt.claims','{"aal":"aal2"}',true);
 if public.fimaac_create_entry_draft_once(k,j,current_date,'Test',lines)<>e then raise exception 'Rejeu MFA incorrect'; end if;
 execute 'reset role';
 delete from public.fimaac_company_access where organization_id=o and company_id=c and user_id=u;
 execute 'set local role authenticated'; denied:=false; begin perform public.fimaac_create_entry_draft_once(k,j,current_date,'Test',lines); exception when insufficient_privilege then denied:=true; end; if not denied then raise exception 'Rejeu après retrait autorisé'; end if;
 perform set_config('request.jwt.claim.sub',outsider::text,true); denied:=false; begin perform public.fimaac_create_entry_draft_once(k,j,current_date,'Test',lines); exception when insufficient_privilege then denied:=true; end; if not denied then raise exception 'Rejeu étranger autorisé'; end if;
 if has_table_privilege('authenticated','public.fimaac_draft_requests','select') or has_function_privilege('anon','public.fimaac_create_entry_draft_once(uuid,uuid,date,text,jsonb)','execute') then raise exception 'Privilèges excessifs'; end if;
 execute 'reset role';
end $$;
rollback;
