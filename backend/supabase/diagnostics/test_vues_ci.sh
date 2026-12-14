#!/usr/bin/env bash
# Exclusivement sur PostgreSQL jetable : les changements sont annulés.
set -euo pipefail
f=backend/supabase/diagnostics/exposition_vues.sql
verifier() {
  local resultat=$1 attendu=$2
  test "$(printf '%s\n' "$resultat" | wc -l)" -eq 4
  printf '%s\n' "$resultat" | grep -Fx "$attendu|f" >/dev/null
}
base=$(psql -X -v ON_ERROR_STOP=1 -qAt -F '|' -f "$f")
test "$(printf '%s\n' "$base" | wc -l)" -eq 4
! printf '%s\n' "$base" | grep -v '|t$'
for cas in \
  'create view public.ci_vue as select id from public.fimaac_documents; grant select on public.ci_vue to anon;|vues_dependantes_anonymes' \
  'create view public.ci_vue as select id from public.fimaac_documents; grant select (id) on public.ci_vue to authenticated;|vues_dependantes_authentifiees' \
  'create schema ci_cache; create view ci_cache.intermediaire as select id from public.fimaac_documents; create view public.ci_vue as select id from ci_cache.intermediaire; grant select on public.ci_vue to authenticated;|vues_dependantes_authentifiees' \
  'create materialized view public.ci_vue as select id from public.fimaac_documents with no data; grant select on public.ci_vue to anon;|vues_dependantes_anonymes' \
  'create view public.fimaac_ci_vue as select 1 as id;|relations_fimaac_inhabituelles'; do
  commande=${cas%|*}; controle=${cas##*|}
  resultat=$(printf 'begin;\n%s\n\\i %s\nrollback;\n' "$commande" "$f" | psql -X -v ON_ERROR_STOP=1 -qAt -F '|')
  verifier "$resultat" "$controle"
done
# Une vue publique non liée aux tables FIMAAC n'est pas dans le périmètre.
resultat=$(printf 'begin;\ncreate view public.ci_vue as select 1 as id; grant select on public.ci_vue to anon;\n\\i %s\nrollback;\n' "$f" | psql -X -v ON_ERROR_STOP=1 -qAt -F '|')
! printf '%s\n' "$resultat" | grep -v '|t$'
