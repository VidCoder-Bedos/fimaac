-- Lecture seule : signal d'alerte de la phase expérimentale fermée.
-- Un résultat « true » ne constitue ni audit complet ni autorisation de bascule.
with tables as (
  select c.oid, c.relname, c.relrowsecurity from pg_class c
  join pg_namespace n on n.oid=c.relnamespace
  where n.nspname='public' and c.relname like 'fimaac\_%' escape '\' and c.relkind in ('r','p')
), fonctions as (
  select p.oid, p.proname || '(' || replace(oidvectortypes(p.proargtypes), ', ', ',') || ')' as signature
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname='public' and p.proname like 'fimaac\_%' escape '\'
), attendu(nom) as (values
 ('fimaac_companies'),('fimaac_company_access'),('fimaac_creation_requests'),('fimaac_documents'),
 ('fimaac_draft_requests'),('fimaac_entry_draft_lines'),('fimaac_entry_drafts'),('fimaac_journal_requests'),
 ('fimaac_journals'),('fimaac_memberships'),('fimaac_organizations'),('fimaac_original_reservations'),
 ('fimaac_original_verifications'),('fimaac_security_events')
), verification as (
 select 'tables_attendues' as controle, not exists(select 1 from attendu a where not exists(select 1 from tables t where t.relname=a.nom)) as conforme
 union all select 'rls_tables', not exists(select 1 from tables where not relrowsecurity)
 union all select 'lecture_anonyme', not exists(select 1 from tables where has_table_privilege('anon',oid,'SELECT'))
 union all select 'colonnes_anonymes', not exists(select 1 from tables t join pg_attribute a on a.attrelid=t.oid and a.attnum>0 and not a.attisdropped cross join (values ('SELECT'),('INSERT'),('UPDATE'),('REFERENCES')) p(privilege_name) where has_column_privilege('anon',t.oid,a.attnum,p.privilege_name))
 union all select 'colonnes_privees', not exists(select 1 from tables t join pg_attribute a on a.attrelid=t.oid and a.attnum>0 and not a.attisdropped cross join (values ('SELECT'),('INSERT'),('UPDATE'),('REFERENCES')) p(privilege_name) where t.relname in ('fimaac_original_reservations','fimaac_original_verifications') and has_column_privilege('authenticated',t.oid,a.attnum,p.privilege_name))
 union all select 'ecriture_colonnes_clients', not exists(select 1 from tables t join pg_attribute a on a.attrelid=t.oid and a.attnum>0 and not a.attisdropped cross join (values ('anon'),('authenticated')) r(role_name) cross join (values ('INSERT'),('UPDATE'),('REFERENCES')) p(privilege_name) where has_column_privilege(r.role_name,t.oid,a.attnum,p.privilege_name))
 union all select 'ecriture_clients', not exists(select 1 from tables t cross join (values ('anon'),('authenticated')) r(role_name) cross join (values ('INSERT'),('UPDATE'),('DELETE'),('TRUNCATE'),('REFERENCES'),('TRIGGER')) p(privilege_name) where has_table_privilege(r.role_name,t.oid,p.privilege_name))
 union all select 'tables_privees', not exists(select 1 from tables where relname in ('fimaac_original_reservations','fimaac_original_verifications') and (has_table_privilege('anon',oid,'SELECT') or has_table_privilege('authenticated',oid,'SELECT')))
 union all select 'fonctions_attendues', not exists(select 1 from (values ('fimaac_active_account()'),('fimaac_mfa_satisfied()'),('fimaac_can_access_company(uuid,uuid)'),('fimaac_check_entry_draft(uuid)'),('fimaac_reserve_original(uuid,uuid,text,text,bigint)'),('fimaac_cancel_original_reservation(uuid)'),('fimaac_finish_verified_original(uuid,uuid,text,uuid,text,bigint,bytea)'),('fimaac_prepare_original_verification(uuid,uuid,text)'),('fimaac_inventory_originals(text,integer)')) x(signature) where not exists(select 1 from fonctions f where f.signature=x.signature))
 union all select 'fonctions_anonymes', not exists(select 1 from fonctions where has_function_privilege('anon',oid,'EXECUTE'))
 union all select 'fonctions_authentifiees', not exists(select 1 from fonctions where has_function_privilege('authenticated',oid,'EXECUTE') and signature not in ('fimaac_active_account()','fimaac_mfa_satisfied()','fimaac_can_access_company(uuid,uuid)','fimaac_check_entry_draft(uuid)'))
 union all select 'bucket_prive', exists(select 1 from storage.buckets where id='fimaac-originals' and public=false and file_size_limit=52428800)
 union all select 'rls_storage', exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='storage' and c.relname='objects' and c.relrowsecurity)
 union all select 'politiques_storage', not exists(select 1 from pg_policies where schemaname='storage' and tablename='objects')
)
select controle, conforme from verification order by controle;
