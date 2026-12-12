-- Diagnostic partiel en lecture seule, sans données métier.
-- Détecte les vues publiques accessibles aux rôles clients qui dépendent,
-- directement ou non, des tables FIMAAC publiques. Ce n'est pas un audit.
with recursive
relations_fimaac as (
  select c.oid from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname='public' and c.relname like 'fimaac\_%' escape '\' and c.relkind in ('r','p')
),
liens as (
  select distinct r.ev_class as vue, d.refobjid as source
  from pg_rewrite r
  join pg_class v on v.oid=r.ev_class and v.relkind in ('v','m')
  join pg_depend d on d.classid='pg_rewrite'::regclass and d.objid=r.oid
                  and d.refclassid='pg_class'::regclass and d.deptype='n'
  where r.rulename='_RETURN' and d.refobjid<>r.ev_class
),
dependances(oid) as (
  select oid from relations_fimaac
  union
  select l.vue from liens l join dependances d on d.oid=l.source
),
vues_publiques as (
  select c.oid from dependances d join pg_class c on c.oid=d.oid
  join pg_namespace n on n.oid=c.relnamespace
  where n.nspname='public' and c.relkind in ('v','m')
),
verification as (
  select 'socle_tables_present' as controle, exists(select 1 from relations_fimaac) as conforme
  union all select 'vues_dependantes_anonymes', not exists (
    select 1 from vues_publiques where has_any_column_privilege('anon',oid,'SELECT')
  )
  union all select 'vues_dependantes_authentifiees', not exists (
    select 1 from vues_publiques where has_any_column_privilege('authenticated',oid,'SELECT')
  )
  union all select 'relations_fimaac_inhabituelles', not exists (
    select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relname like 'fimaac\_%' escape '\' and c.relkind in ('v','m','f')
  )
)
select controle, conforme from verification order by controle;
