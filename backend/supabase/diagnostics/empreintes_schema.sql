-- Indicateurs comparatifs en lecture seule ; ne prouvent ni sécurité ni équivalence.
with relations as (
 select c.oid, c.relname, c.relkind, c.relrowsecurity, c.relforcerowsecurity
 from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where n.nspname='public' and c.relname like 'fimaac\_%' escape '\' and c.relkind in ('r','p')
), elements(categorie, identifiant, contenu) as (
 select 'tables', r.relname::text, jsonb_build_array(r.relkind, r.relrowsecurity, r.relforcerowsecurity)::text from relations r
 union all
 select 'colonnes', r.relname||'.'||a.attname, jsonb_build_array(a.attnum, format_type(a.atttypid,a.atttypmod), a.attnotnull, a.attidentity, a.attgenerated, pg_get_expr(d.adbin,d.adrelid))::text
 from relations r join pg_attribute a on a.attrelid=r.oid and a.attnum>0 and not a.attisdropped
 left join pg_attrdef d on d.adrelid=r.oid and d.adnum=a.attnum
 union all
 select 'contraintes', r.relname||'.'||c.conname, pg_get_constraintdef(c.oid,true)
 from relations r join pg_constraint c on c.conrelid=r.oid
 union all
 select 'index', r.relname||'.'||i.relname, pg_get_indexdef(i.oid)
 from relations r join pg_index x on x.indrelid=r.oid join pg_class i on i.oid=x.indexrelid
 union all
 select 'politiques', p.tablename||'.'||p.policyname, jsonb_build_array(p.permissive,p.roles,p.cmd,p.qual,p.with_check)::text
 from pg_policies p join relations r on r.relname=p.tablename where p.schemaname='public'
 union all
 select 'declencheurs', r.relname||'.'||t.tgname, pg_get_triggerdef(t.oid,true)
 from relations r join pg_trigger t on t.tgrelid=r.oid and not t.tgisinternal
 union all
 select 'fonctions', p.proname||'('||oidvectortypes(p.proargtypes)||')', pg_get_functiondef(p.oid)
 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.proname like 'fimaac\_%' escape '\' and p.prokind='f'
)
select classes.categorie, count(elements.identifiant) as nombre,
 md5(coalesce(jsonb_agg(jsonb_build_array(elements.identifiant,elements.contenu) order by elements.identifiant collate "C") filter (where elements.identifiant is not null),'[]'::jsonb)::text) as md5
from (values ('tables'),('colonnes'),('contraintes'),('index'),('politiques'),('declencheurs'),('fonctions')) classes(categorie)
left join elements on elements.categorie=classes.categorie group by classes.categorie order by classes.categorie collate "C";
