-- Export consultatif borné d'un dossier, sous les mêmes RLS que les lectures.
-- Ni sauvegarde complète ni restauration ; originaux et autres modules absents.
create function public.fimaac_export_company_snapshot(p_company_id uuid)
returns jsonb language plpgsql stable security invoker set search_path=pg_catalog as $$
declare v_company public.fimaac_companies%rowtype; nj bigint; nd bigint; nl bigint; no bigint; result jsonb;
begin
 if p_company_id is null or not public.fimaac_active_account() or not public.fimaac_mfa_satisfied() then
   raise exception 'Accès refusé' using errcode='42501';
 end if;
 select * into v_company from public.fimaac_companies c where c.id=p_company_id;
 if not found then raise exception 'Accès refusé' using errcode='42501'; end if;
 select count(*) into nj from public.fimaac_journals j where j.company_id=p_company_id;
 select count(*) into nd from public.fimaac_entry_drafts d where d.company_id=p_company_id;
 select count(*) into nl from public.fimaac_entry_draft_lines l where l.company_id=p_company_id;
 select count(*) into no from public.fimaac_documents d where d.company_id=p_company_id;
 if nj>500 or nd>1000 or nl>10000 or no>1000 then
   raise exception 'Export trop volumineux' using errcode='54000';
 end if;
 select jsonb_build_object(
   'version',1,'type','fimaac-export-consultatif','created_at',statement_timestamp(),
   'company',jsonb_build_object('id',v_company.id,'organization_id',v_company.organization_id,'name',v_company.name,'country_code',v_company.country_code,'currency_code',v_company.currency_code),
   'journals',coalesce((select jsonb_agg(jsonb_build_object('id',j.id,'code',j.code,'name',j.name) order by j.id) from public.fimaac_journals j where j.company_id=p_company_id),'[]'::jsonb),
   'drafts',coalesce((select jsonb_agg(jsonb_build_object('id',d.id,'journal_id',d.journal_id,'entry_date',d.entry_date,'label',d.label,'created_at',d.created_at) order by d.id) from public.fimaac_entry_drafts d where d.company_id=p_company_id),'[]'::jsonb),
   'lines',coalesce((select jsonb_agg(jsonb_build_object('id',l.id,'entry_id',l.entry_id,'line_number',l.line_number,'account_code',l.account_code,'direction',l.direction,'amount_minor',l.amount_minor::text) order by l.entry_id,l.line_number) from public.fimaac_entry_draft_lines l where l.company_id=p_company_id),'[]'::jsonb),
   'documents',coalesce((select jsonb_agg(jsonb_build_object('id',d.id,'original_name',d.original_name,'declared_content_type',d.declared_content_type,'size_bytes',d.size_bytes::text,'created_at',d.created_at) order by d.id) from public.fimaac_documents d where d.company_id=p_company_id),'[]'::jsonb),
   'counts',jsonb_build_object('journals',nj,'drafts',nd,'lines',nl,'documents',no),
   'limitations',jsonb_build_array('originaux absents','autres modules absents','restauration automatique indisponible')
 ) into result;
 return result;
end $$;
revoke all on function public.fimaac_export_company_snapshot(uuid) from public,anon,authenticated;
-- Activation client après tests HTTP réels et revue de sécurité ; fermée par défaut.
