-- CI uniquement. Ne pas utiliser sur un projet Supabase ou une base réelle.
begin;
do $$
declare u uuid:='c1000000-0000-4000-8000-000000000001'; autre uuid:='c2000000-0000-4000-8000-000000000002'; org uuid; c uuid; j uuid; d uuid; p uuid; e uuid; h text;
begin
 if current_database() <> 'fimaac_test' then raise exception 'Base de test attendue'; end if;
 if exists(select 1 from auth.users) or exists(select 1 from public.fimaac_organizations) then raise exception 'La base de test doit être vide'; end if;
 insert into auth.users(id,email,email_confirmed_at) values(u,'restauration@example.invalid',now()),(autre,'autre@example.invalid',now());
 perform set_config('request.jwt.claim.sub',u::text,true);
 org:=public.fimaac_create_organization_once(gen_random_uuid(),'Cabinet synthétique','TG');
 c:=public.fimaac_create_company_once(gen_random_uuid(),org,'Entreprise synthétique','TG','XOF');
 j:=public.fimaac_create_journal_once(gen_random_uuid(),c,'AC','Achats');
 perform public.fimaac_create_chart_account_once(c,gen_random_uuid(),'401','Fournisseurs');
 perform public.fimaac_create_chart_account_once(c,gen_random_uuid(),'601','Achats');
 p:=public.fimaac_create_period_once(c,gen_random_uuid(),'2026-01-01','2026-12-31');
 d:=public.fimaac_create_entry_draft_once(gen_random_uuid(),j,'2026-03-01','Pièce synthétique','[{"account_code":"601","direction":"debit","amount_minor":"9007199254740993"},{"account_code":"401","direction":"credit","amount_minor":"9007199254740993"}]'::jsonb);
 h:=public.fimaac_preview_posting(c,d)->>'digest';
 e:=public.fimaac_post_draft(d,p,gen_random_uuid(),h,true);
 perform public.fimaac_reverse_entry(e,p,'2026-03-02','Correction synthétique',gen_random_uuid(),true);
 insert into auth.mfa_factors(id,user_id,factor_type,status,created_at,updated_at) values(gen_random_uuid(),u,'totp','verified',now(),now());
 perform set_config('request.jwt.claim.sub',autre::text,true);
 org:=public.fimaac_create_organization_once(gen_random_uuid(),'Autre cabinet synthétique','TG');
 perform public.fimaac_create_company_once(gen_random_uuid(),org,'Autre entreprise synthétique','TG','XOF');
end $$;
set constraints fimaac_require_sealed_entry immediate;
commit;
