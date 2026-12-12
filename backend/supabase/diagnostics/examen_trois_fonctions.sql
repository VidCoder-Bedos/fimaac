-- Comparaison ciblée du relevé : suppression EXACTE de deux commentaires connus
-- et suppression APPROXIMATIVE des espaces dans la troisième définition.
-- Ce n'est pas un analyseur SQL et ce n'est pas une preuve d'équivalence.
select p.proname,
 md5(case p.proname
   when 'fimaac_can_access_company' then regexp_replace(pg_get_functiondef(p.oid), E'[ \t\r\n]+', '', 'g')
   when 'fimaac_create_journal_once' then replace(pg_get_functiondef(p.oid), E' -- Le verrou sur l''appartenance protège aussi les rejeux contre une révocation simultanée.\n', '')
   when 'fimaac_reserve_original' then replace(pg_get_functiondef(p.oid), E' -- Un seul verrou acteur protège à la fois les limites et l''idempotence.\n', '')
 end) as md5
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and p.proname in ('fimaac_can_access_company','fimaac_create_journal_once','fimaac_reserve_original')
order by p.proname;
