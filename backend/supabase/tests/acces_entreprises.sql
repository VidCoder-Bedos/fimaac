-- Uniquement sur base de test ou vide : aucun enregistrement conservé.
begin;
grant execute on function public.fimaac_create_entry_draft(uuid,date,text,jsonb) to authenticated;
do $$
declare u uuid:=gen_random_uuid(); admin_id uuid:=gen_random_uuid(); stranger uuid:=gen_random_uuid(); o uuid:=gen_random_uuid(); other_org uuid:=gen_random_uuid(); c1 uuid:=gen_random_uuid(); c2 uuid:=gen_random_uuid(); cx uuid:=gen_random_uuid(); j1 uuid:=gen_random_uuid(); j2 uuid:=gen_random_uuid(); d2 uuid:=gen_random_uuid(); blocked boolean;
begin
 insert into auth.users(id,email,email_confirmed_at) values(u,u::text||'@example.invalid',now()),(admin_id,admin_id::text||'@example.invalid',now()),(stranger,stranger::text||'@example.invalid',now());
 insert into public.fimaac_organizations(id,name,country_code) values(o,'Test','TG'),(other_org,'Externe','TG');
 insert into public.fimaac_memberships(organization_id,user_id,role) values(o,u,'accountant'),(o,admin_id,'admin'),(other_org,stranger,'owner');
 insert into public.fimaac_companies(id,organization_id,name,country_code,currency_code) values(c1,o,'A','TG','XOF'),(c2,o,'B','TG','XOF'),(cx,other_org,'C','TG','XOF');
 insert into public.fimaac_company_access(organization_id,company_id,user_id) values(o,c1,u);
 insert into public.fimaac_journals(id,organization_id,company_id,code,name) values(j1,o,c1,'ACH','A'),(j2,o,c2,'ACH','B');
 insert into public.fimaac_documents(id,organization_id,company_id,original_name,storage_key,declared_content_type,size_bytes,uploaded_by) values(d2,o,c2,'Test',gen_random_uuid()::text,'text/plain',1,admin_id);
 blocked:=false; begin insert into public.fimaac_company_access(organization_id,company_id,user_id) values(o,cx,u); exception when foreign_key_violation then blocked:=true; end; if not blocked then raise exception 'Attribution inter-organisation acceptée'; end if;
 perform set_config('request.jwt.claim.sub',u::text,true); execute 'set local role authenticated';
 if not exists(select 1 from public.fimaac_companies where id=c1) or exists(select 1 from public.fimaac_companies where id in(c2,cx)) or exists(select 1 from public.fimaac_journals where id=j2) or exists(select 1 from public.fimaac_documents where id=d2) then raise exception 'Fuite de dossier'; end if;
 if public.fimaac_can_access_company(o,c2) then raise exception 'Dossier non attribué autorisé'; end if;
 blocked:=false; begin perform public.fimaac_create_entry_draft(j2,current_date,'Interdit','[{"account_code":"601","direction":"debit","amount_minor":"1"}]'::jsonb); exception when insufficient_privilege then blocked:=true; end; if not blocked then raise exception 'Création dans un dossier non attribué'; end if;
 perform public.fimaac_create_entry_draft(j1,current_date,'Autorisé','[{"account_code":"601","direction":"debit","amount_minor":"1"}]'::jsonb);
 if has_table_privilege('authenticated','public.fimaac_company_access','insert') then raise exception 'Attribution modifiable par le client'; end if;
 perform set_config('request.jwt.claim.sub',admin_id::text,true);
 if not exists(select 1 from public.fimaac_companies where id=c2) or exists(select 1 from public.fimaac_companies where id=cx) then raise exception 'Périmètre administrateur incorrect'; end if;
 perform set_config('request.jwt.claim.sub',stranger::text,true);
 if exists(select 1 from public.fimaac_companies where id in(c1,c2)) then raise exception 'Fuite inter-organisation'; end if;
 execute 'reset role';
end $$;
rollback;
