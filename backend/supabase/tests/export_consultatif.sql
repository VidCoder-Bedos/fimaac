-- Données synthétiques ; la transaction est annulée.
begin;
grant execute on function public.fimaac_export_company_snapshot(uuid) to authenticated;
do $$
declare u uuid:=gen_random_uuid(); other uuid:=gen_random_uuid(); org uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); c2 uuid:=gen_random_uuid(); j uuid:=gen_random_uuid(); d uuid:=gen_random_uuid(); x jsonb; refus boolean;
begin
 insert into auth.users(id,email,email_confirmed_at) values(u,u::text||'@example.invalid',now()),(other,other::text||'@example.invalid',now());
 insert into public.fimaac_organizations(id,name,country_code) values(org,'Test','TG');
 insert into public.fimaac_memberships(organization_id,user_id,role) values(org,u,'accountant'),(org,other,'viewer');
 insert into public.fimaac_companies(id,organization_id,name,country_code,currency_code) values(c,org,'Visible','TG','XOF'),(c2,org,'Autre','TG','XOF');
 insert into public.fimaac_company_access(organization_id,company_id,user_id) values(org,c,u);
 insert into public.fimaac_journals(id,organization_id,company_id,code,name) values(j,org,c,'AC','Achats');
 insert into public.fimaac_entry_drafts(id,organization_id,company_id,journal_id,entry_date,label,created_by) values(d,org,c,j,current_date,'Brouillon',u);
 insert into public.fimaac_entry_draft_lines(organization_id,company_id,entry_id,line_number,account_code,direction,amount_minor) values(org,c,d,1,'401','credit',9223372036854775807),(org,c,d,2,'601','debit',9223372036854775807);
 insert into public.fimaac_documents(organization_id,company_id,original_name,storage_key,declared_content_type,size_bytes,uploaded_by) values(org,c,'test.pdf','cle-privee','application/pdf',3,u);
 perform set_config('request.jwt.claim.sub',u::text,true); execute 'set local role authenticated';
 x:=public.fimaac_export_company_snapshot(c);
 if x->>'type'<>'fimaac-export-consultatif' or x->'company'->>'id'<>c::text or x->'counts'->>'lines'<>'2' or x->'lines'->0->>'amount_minor'<>'9223372036854775807' or x::text like '%cle-privee%' then raise exception 'Export invalide ou fuite de clé'; end if;
 refus:=false; begin perform public.fimaac_export_company_snapshot(c2); exception when insufficient_privilege then refus:=true; end; if not refus then raise exception 'Autre dossier accessible'; end if;
 execute 'reset role';
 insert into auth.mfa_factors(id,user_id,factor_type,status,created_at,updated_at) values(gen_random_uuid(),u,'totp','verified',now(),now());
 execute 'set local role authenticated'; refus:=false; begin perform public.fimaac_export_company_snapshot(c); exception when insufficient_privilege then refus:=true; end; if not refus then raise exception 'MFA ignoré'; end if;
 perform set_config('request.jwt.claims','{"aal":"aal2"}',true); x:=public.fimaac_export_company_snapshot(c);
 execute 'reset role'; update auth.users set banned_until=now()+interval '1 hour' where id=u;
 execute 'set local role authenticated'; refus:=false; begin perform public.fimaac_export_company_snapshot(c); exception when insufficient_privilege then refus:=true; end; if not refus then raise exception 'Compte banni accepté'; end if;
 execute 'reset role';
 delete from public.fimaac_company_access where organization_id=org and company_id=c and user_id=u;
 update auth.users set banned_until=null where id=u;
 execute 'set local role authenticated'; refus:=false; begin perform public.fimaac_export_company_snapshot(c); exception when insufficient_privilege then refus:=true; end; if not refus then raise exception 'Révocation ignorée'; end if;
 execute 'reset role';
 insert into public.fimaac_company_access(organization_id,company_id,user_id) values(org,c,u);
 insert into public.fimaac_journals(organization_id,company_id,code,name)
 select org,c,'Z'||n::text,'Journal test' from generate_series(1,500) n;
 execute 'set local role authenticated'; refus:=false;
 begin perform public.fimaac_export_company_snapshot(c); exception when program_limit_exceeded then refus:=true; end;
 if not refus then raise exception 'Export tronqué ou limite non appliquée'; end if;
 execute 'reset role';
end $$;
rollback;
