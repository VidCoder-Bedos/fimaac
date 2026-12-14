-- Parcours synthétique de bout en bout, grants temporaires et rollback obligatoire.
begin;
grant execute on function public.fimaac_create_organization_once(uuid,text,text),public.fimaac_create_company_once(uuid,uuid,text,text,text),public.fimaac_create_journal_once(uuid,uuid,text,text),public.fimaac_create_entry_draft_once(uuid,uuid,date,text,jsonb),public.fimaac_create_chart_account_once(uuid,uuid,text,text),public.fimaac_create_period_once(uuid,uuid,date,date),public.fimaac_preview_posting(uuid,uuid),public.fimaac_open_periods_for_draft(uuid,uuid),public.fimaac_post_draft(uuid,uuid,uuid,text,boolean),public.fimaac_reverse_entry(uuid,uuid,date,text,uuid,boolean),public.fimaac_trial_balance(uuid,date,date),public.fimaac_close_period_for_company(uuid,uuid),public.fimaac_recent_posting_requests(),public.fimaac_list_posted_entries(uuid,date,uuid,integer),public.fimaac_posted_entry_detail(uuid,uuid),public.fimaac_open_periods_for_date(uuid,date),public.fimaac_recent_reversal_requests() to authenticated;
do $$
declare u uuid:=gen_random_uuid(); intrus uuid:=gen_random_uuid(); org uuid; c uuid; j uuid; d uuid; p uuid; e uuid; r uuid; req uuid:=gen_random_uuid(); revreq uuid:=gen_random_uuid(); h text; refused boolean; snap jsonb;
begin
 insert into auth.users(id,email,email_confirmed_at) values(u,u::text||'@example.invalid',now()),(intrus,intrus::text||'@example.invalid',now());
 perform set_config('request.jwt.claim.sub',u::text,true); execute 'set local role authenticated';
 org:=public.fimaac_create_organization_once(gen_random_uuid(),'Cabinet synthétique','TG');
 c:=public.fimaac_create_company_once(gen_random_uuid(),org,'Société synthétique','TG','XOF');
 j:=public.fimaac_create_journal_once(gen_random_uuid(),c,'AC','Achats');
 perform public.fimaac_create_chart_account_once(c,gen_random_uuid(),'401','Fournisseurs');
 perform public.fimaac_create_chart_account_once(c,gen_random_uuid(),'601','Achats');
 p:=public.fimaac_create_period_once(c,gen_random_uuid(),'2026-01-01','2026-12-31');
 d:=public.fimaac_create_entry_draft_once(gen_random_uuid(),j,'2026-03-01','Pièce synthétique','[{"account_code":"601","direction":"debit","amount_minor":"9007199254740993"},{"account_code":"401","direction":"credit","amount_minor":"9007199254740993"}]'::jsonb);
 snap:=public.fimaac_preview_posting(c,d);h:=snap->>'digest';
 if snap->>'balanced'<>'true' or snap->>'debit_minor'<>'9007199254740993' or (select count(*) from public.fimaac_open_periods_for_draft(c,d) where id=p)<>1 then raise exception 'Revue ou période incohérente'; end if;
 refused:=false;begin perform public.fimaac_post_draft(d,p,req,h,false);exception when invalid_parameter_value then refused:=true;end;if not refused then raise exception 'Consentement absent accepté';end if;
 e:=public.fimaac_post_draft(d,p,req,h,true);
 if e<>public.fimaac_post_draft(d,p,req,h,true) then raise exception 'Rejeu de validation incorrect';end if;
 if not exists(select 1 from public.fimaac_recent_posting_requests() where request_id=req and entry_id=e and draft_id=d) then raise exception 'Réconciliation absente';end if;
 if (select net_debit_minor from public.fimaac_trial_balance(c,'2026-01-01','2026-12-31') where account_code='601')<>'9007199254740993' then raise exception 'Balance initiale incorrecte';end if;
 if (select count(*) from public.fimaac_open_periods_for_date(c,'2026-03-02') where id=p)<>1 then raise exception 'Période de correction absente';end if;
 r:=public.fimaac_reverse_entry(e,p,'2026-03-02','Correction synthétique',revreq,true);
 if not exists(select 1 from public.fimaac_recent_reversal_requests() where request_id=revreq and entry_id=r and source_id=e and company_id=c) then raise exception 'Historique correction absent';end if;
 if (select net_debit_minor from public.fimaac_trial_balance(c,'2026-01-01','2026-12-31') where account_code='601')<>'0' then raise exception 'Contrepassation absente de la balance';end if;
 if (select count(*) from public.fimaac_recent_posting_requests())<>1 then raise exception 'Contrepassation confondue avec validation de brouillon';end if;
 if (select count(*) from public.fimaac_list_posted_entries(c,null,null,25))<>2 then raise exception 'Liste des écritures incorrecte';end if;
 if public.fimaac_posted_entry_detail(c,e)->>'reversed_by'<>r::text or public.fimaac_posted_entry_detail(c,r)->>'reversal_of'<>e::text or public.fimaac_posted_entry_detail(c,e)->>'debit_minor'<>'9007199254740993' then raise exception 'Détail ou lien de contrepassation incorrect';end if;
 if (select count(*) from public.fimaac_list_posted_entries(c,'2026-03-02',r,25))<>1 then raise exception 'Curseur incorrect';end if;

 if not public.fimaac_close_period_for_company(c,p) then raise exception 'Clôture refusée';end if;
 if exists(select 1 from public.fimaac_open_periods_for_date(c,'2026-03-02')) then raise exception 'Période close proposée';end if;
 if exists(select 1 from public.fimaac_open_periods_for_draft(c,d)) then raise exception 'Période close encore ouverte';end if;

 execute 'reset role'; update public.fimaac_memberships set role='accountant' where organization_id=org and user_id=u;
 insert into public.fimaac_company_access(organization_id,company_id,user_id) values(org,c,u); execute 'set local role authenticated';
 if not exists(select 1 from public.fimaac_recent_reversal_requests() where request_id=revreq) then raise exception 'Historique correction comptable attribué absent';end if;
 execute 'reset role'; delete from public.fimaac_company_access where organization_id=org and company_id=c and user_id=u; execute 'set local role authenticated';
 if exists(select 1 from public.fimaac_recent_reversal_requests()) then raise exception 'Historique correction après révocation';end if;
 execute 'reset role';update public.fimaac_memberships set role='owner' where organization_id=org and user_id=u;execute 'set local role authenticated';
 execute 'reset role'; insert into public.fimaac_memberships(organization_id,user_id,role) values(org,intrus,'accountant');
 insert into public.fimaac_company_access(organization_id,company_id,user_id) values(org,c,intrus);
 perform set_config('request.jwt.claim.sub',intrus::text,true); execute 'set local role authenticated';
 if public.fimaac_posted_entry_detail(c,e)->>'id'<>e::text then raise exception 'Comptable attribué refusé';end if;
 execute 'reset role'; delete from public.fimaac_company_access where organization_id=org and company_id=c and user_id=intrus;
 execute 'set local role authenticated';refused:=false;begin perform public.fimaac_posted_entry_detail(c,e);exception when insufficient_privilege then refused:=true;end;if not refused then raise exception 'Révocation dossier ignorée';end if;
 execute 'reset role';delete from public.fimaac_memberships where organization_id=org and user_id=intrus;
 insert into auth.mfa_factors(id,user_id,factor_type,status,created_at,updated_at) values(gen_random_uuid(),u,'totp','verified',now(),now());
 perform set_config('request.jwt.claim.sub',u::text,true);execute 'set local role authenticated';refused:=false;
 begin perform public.fimaac_posted_entry_detail(c,e);exception when insufficient_privilege then refused:=true;end;if not refused then raise exception 'MFA ignoré';end if;
 if exists(select 1 from public.fimaac_recent_reversal_requests()) then raise exception 'Historique correction sans MFA';end if;
 perform set_config('request.jwt.claims','{"aal":"aal2"}',true);if public.fimaac_posted_entry_detail(c,e)->>'id'<>e::text then raise exception 'MFA refusé';end if;
 perform set_config('request.jwt.claim.sub',intrus::text,true);refused:=false;
 begin perform public.fimaac_trial_balance(c,'2026-01-01','2026-12-31');exception when insufficient_privilege then refused:=true;end;
 if not refused or exists(select 1 from public.fimaac_recent_posting_requests()) or exists(select 1 from public.fimaac_recent_reversal_requests()) then raise exception 'Isolation rompue';end if;
 refused:=false;begin perform public.fimaac_open_periods_for_date(c,'2026-03-02');exception when insufficient_privilege then refused:=true;end;if not refused then raise exception 'Périodes exposées';end if;
 refused:=false;begin perform public.fimaac_posted_entry_detail(c,e);exception when insufficient_privilege then refused:=true;end;if not refused then raise exception 'Détail exposé';end if;
 refused:=false;begin perform public.fimaac_list_posted_entries(c,null,null,25);exception when insufficient_privilege then refused:=true;end;if not refused then raise exception 'Liste exposée';end if;

 execute 'reset role';
 if (select count(*) from public.fimaac_posted_entries where id in(e,r))<>2 then raise exception 'Écritures attendues absentes';end if;
end $$;
set constraints fimaac_require_sealed_entry immediate;
rollback;
