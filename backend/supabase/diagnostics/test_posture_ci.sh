#!/usr/bin/env bash
# Uniquement PostgreSQL jetable de CI. Les altérations sont annulées.
set -euo pipefail
f=backend/supabase/diagnostics/posture_fermee.sql
verifier() {
  local resultat=$1 attendu=$2
  test "$(printf '%s\n' "$resultat" | wc -l)" -eq 14
  printf '%s\n' "$resultat" | grep -Fx "$attendu|f" >/dev/null
}
base=$(psql -X -v ON_ERROR_STOP=1 -qAt -F '|' -f "$f")
test "$(printf '%s\n' "$base" | wc -l)" -eq 14
! printf '%s\n' "$base" | grep -v '|t$'
for cas in 'grant select on public.fimaac_documents to anon;|lecture_anonyme' 'grant select (original_name) on public.fimaac_documents to anon;|colonnes_anonymes' 'grant select (object_key) on public.fimaac_original_reservations to authenticated;|colonnes_privees' 'grant update (original_name) on public.fimaac_documents to authenticated;|ecriture_colonnes_clients' 'grant select on public.fimaac_original_reservations to authenticated;|tables_privees' 'drop function public.fimaac_cancel_original_reservation(uuid);|fonctions_attendues' 'grant insert on public.fimaac_documents to authenticated;|ecriture_clients' 'alter table public.fimaac_documents disable row level security;|rls_tables' 'grant execute on function public.fimaac_reserve_original(uuid,uuid,text,text,bigint) to authenticated;|fonctions_authentifiees' 'create policy fimaac_ci_tmp on storage.objects for select to anon using (true);|politiques_storage' 'update storage.buckets set public=true where id='\''fimaac-originals'\'';|bucket_prive'; do
  commande=${cas%|*}; controle=${cas##*|}
  resultat=$(printf 'begin;\n%s\n\\i %s\nrollback;\n' "$commande" "$f" | psql -X -v ON_ERROR_STOP=1 -qAt -F '|')
  verifier "$resultat" "$controle"
done
