-- Test synthétique et permissions temporaires ; transaction annulée.
begin;
grant execute on function public.fimaac_preview_posting(uuid,uuid),public.fimaac_open_periods_for_draft(uuid,uuid),public.fimaac_post_draft(uuid,uuid,uuid,text,boolean) to authenticated;
do $$
declare u uuid:=gen_random_uuid(); v uuid:=gen_random_uuid(); org uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); c2 uuid:=gen_random_uuid(); j uuid:=gen_random_uuid(); d uuid:=gen_random_uuid(); p uuid:=gen_random_uuid(); x jsonb; digest text; attendu text; failed boolean;
begin
 insert into auth.users(id,email,email_confirmed_at) values(u,u::text||'@example.invalid',now()),(v,v::text||'@example.invalid',now());
 insert into public.fimaac_organizations(id,name,country_code) values(org,'Test','TG');
 insert into public.fimaac_memberships(organization_id,user_id,role) values(org,u,'owner'),(org,v,'accountant');
 insert into public.fimaac_companies(id,organization_id,name,country_code,currency_code) values(c,org,'Test','TG','XOF'),(c2,org,'Autre','TG','XOF');
 insert into public.fimaac_chart_accounts(organization_id,company_id,code,label,created_by) values(org,c,'401','Fournisseurs',u),(org,c,'601','Achats',u);
 insert into public.fimaac_journals(id,organization_id,company_id,code,name) values(j,org,c,'AC','Achats');
 insert into public.fimaac_entry_drafts(id,organization_id,company_id,journal_id,entry_date,label,created_by) values(d,org,c,j,'2026-05-01','Test',u);
 insert into public.fimaac_entry_draft_lines(organization_id,company_id,entry_id,line_number,account_code,direction,amount_minor) values(org,c,d,1,'401','credit',9223372036854775807),(org,c,d,2,'601','debit',9223372036854775807);
 insert into public.fimaac_periods(id,organization_id,company_id,starts_on,ends_on,created_by) values(p,org,c,'2026-01-01','2026-12-31',u);
 attendu:=public.fimaac_draft_digest(d); perform set_config('request.jwt.claim.sub',u::text,true); execute 'set local role authenticated';
 x:=public.fimaac_preview_posting(c,d); digest:=x->>'digest';
 if x->>'draft_id'<>d::text or x->>'company_id'<>c::text or x->>'line_count'<>'2' or x->>'balanced'<>'true' or x->'lines'->0->>'amount_minor'<>'9223372036854775807' or x->'lines'->0->>'account_label'<>'Fournisseurs' or digest<>attendu then raise exception 'Revue incohérente'; end if;
 if (select count(*) from public.fimaac_open_periods_for_draft(c,d))<>1 then raise exception 'Période absente'; end if;
 failed:=false; begin perform public.fimaac_preview_posting(c2,d); exception when insufficient_privilege then failed:=true; end; if not failed then raise exception 'Autre dossier accepté'; end if;
 execute 'reset role'; update public.fimaac_entry_draft_lines set account_code='inconnu' where entry_id=d and line_number=1;
 execute 'set local role authenticated'; x:=public.fimaac_preview_posting(c,d);
 if x->>'digest'=digest or x->'lines'->0->>'account_active'<>'false' or x->'lines'->0->'account_label'<>'null'::jsonb then raise exception 'Changement non signalé'; end if;
 failed:=false; begin perform public.fimaac_post_draft(d,p,gen_random_uuid(),digest,true); exception when invalid_parameter_value then failed:=true; end; if not failed then raise exception 'Ancienne revue acceptée'; end if;
 perform set_config('request.jwt.claim.sub',v::text,true); failed:=false; begin perform public.fimaac_preview_posting(c,d); exception when insufficient_privilege then failed:=true; end; if not failed then raise exception 'Comptable non attribué accepté'; end if;
 execute 'reset role'; insert into public.fimaac_company_access(organization_id,company_id,user_id) values(org,c,v); execute 'set local role authenticated';
 if public.fimaac_preview_posting(c,d)->>'draft_id'<>d::text then raise exception 'Attribution ignorée'; end if;
 execute 'reset role'; delete from public.fimaac_company_access where organization_id=org and company_id=c and user_id=v; execute 'set local role authenticated';
 failed:=false; begin perform public.fimaac_open_periods_for_draft(c,d); exception when insufficient_privilege then failed:=true; end; if not failed then raise exception 'Révocation ignorée'; end if;
 execute 'reset role'; insert into auth.mfa_factors(id,user_id,factor_type,status,created_at,updated_at) values(gen_random_uuid(),u,'totp','verified',now(),now());
 perform set_config('request.jwt.claim.sub',u::text,true); execute 'set local role authenticated'; failed:=false; begin perform public.fimaac_preview_posting(c,d); exception when insufficient_privilege then failed:=true; end; if not failed then raise exception 'MFA ignoré'; end if;
 perform set_config('request.jwt.claims','{"aal":"aal2"}',true); if public.fimaac_preview_posting(c,d)->>'draft_id'<>d::text then raise exception 'MFA invalide'; end if;
end $$;
rollback;
