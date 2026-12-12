-- Lecture seule : comparaison limitée des droits EFFECTIFS de deux rôles API.
-- Ne permet pas, à elle seule, de déduire le comportement HTTP ou RLS.
with roles(nom) as (values ('anon'),('authenticated')),
tables as (
 select c.oid,c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where n.nspname='public' and c.relname like 'fimaac\_%' escape '\' and c.relkind in ('r','p')
), fonctions as (
 select p.oid,p.proname||'('||oidvectortypes(p.proargtypes)||')' as signature
 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.proname like 'fimaac\_%' escape '\' and p.prokind='f'
), droits(categorie, identifiant, valeur) as (
 select 'schema', r.nom, jsonb_build_array(has_schema_privilege(r.nom,'public','USAGE'),has_schema_privilege(r.nom,'public','CREATE')) from roles r
 union all
 select 'tables', jsonb_build_array(r.nom,t.relname,p.nom)::text,
   jsonb_build_array(has_table_privilege(r.nom,t.oid,p.nom),has_table_privilege(r.nom,t.oid,p.nom||' WITH GRANT OPTION'))
 from roles r cross join tables t cross join (values ('SELECT'),('INSERT'),('UPDATE'),('DELETE'),('TRUNCATE'),('REFERENCES'),('TRIGGER'),('MAINTAIN')) p(nom)
 union all
 select 'colonnes', jsonb_build_array(r.nom,t.relname,a.attname,p.nom)::text,
   jsonb_build_array(has_column_privilege(r.nom,t.oid,a.attnum,p.nom),has_column_privilege(r.nom,t.oid,a.attnum,p.nom||' WITH GRANT OPTION'))
 from roles r cross join tables t join pg_attribute a on a.attrelid=t.oid and a.attnum>0 and not a.attisdropped
 cross join (values ('SELECT'),('INSERT'),('UPDATE'),('REFERENCES')) p(nom)
 union all
 select 'fonctions',jsonb_build_array(r.nom,f.signature)::text,
   jsonb_build_array(has_function_privilege(r.nom,f.oid,'EXECUTE'),has_function_privilege(r.nom,f.oid,'EXECUTE WITH GRANT OPTION'))
 from roles r cross join fonctions f
)
select c.categorie, count(d.identifiant) as nombre,
 md5(coalesce(jsonb_agg(jsonb_build_array(d.identifiant,d.valeur) order by d.identifiant collate "C") filter (where d.identifiant is not null),'[]'::jsonb)::text) as md5
from (values ('schema'),('tables'),('colonnes'),('fonctions')) c(categorie)
left join droits d on d.categorie=c.categorie group by c.categorie order by c.categorie collate "C";
