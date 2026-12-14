#!/usr/bin/env bash
# Exclusivement une base PostgreSQL jetable ; toutes les modifications sont annulées.
set -euo pipefail
f=backend/supabase/diagnostics/empreintes_schema.sql
capturer() { printf 'begin;\n%s\n\\i %s\nrollback;\n' "$1" "$f" | psql -X -v ON_ERROR_STOP=1 -qAt -F '|'; }
ligne() { printf '%s\n' "$1" | grep -E "^$2\\|"; }
base=$(capturer '')
test "$(printf '%s\n' "$base" | wc -l)" -eq 7
for cas in \
 'alter table public.fimaac_documents add column test_comparaison integer;|colonnes' \
 'create policy fimaac_test_comparaison on public.fimaac_documents for select to anon using (true);|politiques' \
 'alter function public.fimaac_can_access_company(uuid,uuid) volatile;|fonctions' \
 'create index fimaac_test_comparaison on public.fimaac_documents (original_name);|index'; do
  commande=${cas%|*}; categorie=${cas##*|}
  modifie=$(capturer "$commande")
  test "$(ligne "$base" "$categorie")" != "$(ligne "$modifie" "$categorie")"
done
# Ces noms composés dépassent 63 octets. Le type PostgreSQL name tronquerait
# leur suffixe dans l'UNION et rendrait le classement ambigu.
prefixe='fimaac_test_table_au_nom_volontairement_long_pour_la_comparaison'
a="create table public.$prefixe (v integer, constraint contrainte_commune_au_nom_long_aaa check(v > 0), constraint contrainte_commune_au_nom_long_bbb check(v > 1));"
b="$a alter table public.$prefixe drop constraint contrainte_commune_au_nom_long_bbb; alter table public.$prefixe add constraint contrainte_commune_au_nom_long_bbb check(v > 2);"
original=$(capturer "$a"); change=$(capturer "$b")
test "$(ligne "$original" contraintes)" != "$(ligne "$change" contraintes)"
