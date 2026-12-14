#!/usr/bin/env node
// Revue locale uniquement : aucune connexion, exécution SQL ou modification du dépôt.
import { mkdtemp, open, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const texteValide = s => typeof s === 'string' && Buffer.byteLength(s) <= 1024 * 1024 && !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]/.test(s);
export async function comparerTexte(snapshot, version, dossier = 'backend/supabase/migrations') {
  if (!/^\d{14}$/.test(version) || !Array.isArray(snapshot) || !snapshot.length || snapshot.length > 1000) throw new Error('Entrée invalide');
  const matches = snapshot.filter(x => x && typeof x === 'object' && !Array.isArray(x) && x.version === version);
  if (matches.length !== 1 || typeof matches[0].name !== 'string' || !/^[a-z0-9_]+$/.test(matches[0].name) || !Array.isArray(matches[0].statements) || !matches[0].statements.length || matches[0].statements.length > 1000 || !matches[0].statements.every(texteValide)) throw new Error('Migration distante invalide');
  const distant = matches[0].statements.join('\n');
  if (!texteValide(distant)) throw new Error('Migration distante trop grande');
  const noms = (await readdir(dossier)).filter(n => n.startsWith(`${version}_`) && n.endsWith('.sql'));
  if (noms.length !== 1 || !new RegExp(`^${version}_[a-z0-9_]+\\.sql$`).test(noms[0])) throw new Error('Migration locale manquante ou ambiguë');
  const local = await readFile(join(dossier, noms[0]), 'utf8');
  if (!texteValide(local)) throw new Error('Migration locale invalide');
  const repertoire = await mkdtemp(join(tmpdir(), 'fimaac-diff-'));
  try {
    const a = join(repertoire, 'distant.sql'), b = join(repertoire, 'local.sql');
    await writeFile(a, distant, { mode: 0o600 }); await writeFile(b, local, { mode: 0o600 });
    const r = spawnSync('git', ['-c', 'core.quotePath=false', 'diff', '--no-index', '--no-ext-diff', '--no-textconv', '--no-color', '--text', '--', a, b], { encoding: 'utf8', timeout: 10000, maxBuffer: 3 * 1024 * 1024 });
    if (r.error || (r.status !== 0 && r.status !== 1)) throw new Error('Comparaison impossible');
    // Ne pas exposer les noms temporaires ; aucune séquence de contrôle dans le SQL.
    const sortie = r.stdout.replaceAll(repertoire, '[temporaire]');
    return { nomDistant: matches[0].name, nomLocal: noms[0].slice(15, -4), differents: r.status === 1 || matches[0].name !== noms[0].slice(15, -4), sortie };
  } finally { await rm(repertoire, { recursive: true, force: true }); }
}
async function charger(chemin) {
  const f = await open(chemin, 'r');
  try {
    const stat = await f.stat(); if (!stat.isFile() || stat.size < 2 || stat.size > 2 * 1024 * 1024) throw new Error();
    const buf = Buffer.alloc(stat.size); let n = 0;
    while (n < buf.length) { const r = await f.read(buf, n, buf.length - n, n); if (!r.bytesRead) throw new Error(); n += r.bytesRead; }
    const fin = await f.stat(); if (stat.size !== fin.size || stat.mtimeMs !== fin.mtimeMs || stat.ctimeMs !== fin.ctimeMs) throw new Error();
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(buf));
  } finally { await f.close(); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (process.argv.length !== 4) { console.error('Usage : node scripts/diff-migration-cloud.mjs HISTORIQUE_SQL.json VERSION'); process.exitCode = 2; }
  else try {
    const r = await comparerTexte(await charger(process.argv[2]), process.argv[3]);
    console.log(`Noms — distant : ${r.nomDistant} ; local : ${r.nomLocal}`);
    if (r.sortie) process.stdout.write(r.sortie);
    console.log('Comparaison textuelle seulement : ne vérifie pas le schéma, les droits ni les données.');
    if (r.differents) process.exitCode = 3;
  } catch { console.error('Entrée invalide ou comparaison impossible. Aucune modification effectuée.'); process.exitCode = 1; }
}
