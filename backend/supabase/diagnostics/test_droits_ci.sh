#!/usr/bin/env bash
# Exclusivement une base PostgreSQL jetable ; transactions annulées.
set -euo pipefail
f=backend/supabase/diagnostics/empreintes_droits.sql
capturer() { printf 'begin;\n%s\n\\i %s\nrollback;\n' "$1" "$f" | psql -X -v ON_ERROR_STOP=1 -qAt -F '|'; }
ligne() { printf '%s\n' "$1" | grep -E "^$2\\|"; }
base=$(capturer '')
test "$(printf '%s\n' "$base" | wc -l)" -eq 4
for cas in \
 'grant create on schema public to anon;|schema' \
 'grant insert on public.fimaac_documents to anon;|tables' \
 'grant select (object_key) on public.fimaac_original_reservations to authenticated;|colonnes' \
 'grant execute on function public.fimaac_reserve_original(uuid,uuid,text,text,bigint) to authenticated;|fonctions' \
 'grant select on public.fimaac_documents to authenticated with grant option;|tables'; do
  commande=${cas%|*}; categorie=${cas##*|}
  modifie=$(capturer "$commande")
  test "$(ligne "$base" "$categorie")" != "$(ligne "$modifie" "$categorie")"
done
