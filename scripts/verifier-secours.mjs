#!/usr/bin/env node
import { open } from 'node:fs/promises';
import { verifierSecours } from './lib/verifier-secours.mjs';

if (process.argv.length !== 3) {
  console.error('Usage : node scripts/verifier-secours.mjs CHEMIN_ARCHIVE.zip');
  process.exitCode = 2;
} else {
  let file;
  try {
    file = await open(process.argv[2], 'r');
    const stat = await file.stat();
    if (!stat.isFile() || stat.size > 110 * 1024 * 1024 || stat.size < 22) throw new Error('Fichier invalide ou trop volumineux.');
    const data = Buffer.alloc(stat.size);
    let pos = 0;
    while (pos < data.length) { const { bytesRead } = await file.read(data, pos, data.length - pos, pos); if (!bytesRead) throw new Error('Lecture incomplète.'); pos += bytesRead; }
    const resultat = verifierSecours(data);
    console.log(`Contrôle réussi : ${resultat.inclus} fichier(s) inclus, ${resultat.absents} absent(s), ${resultat.octets} octets inclus.`);
    console.log('Ce contrôle ne prouve ni authenticité, ni sauvegarde complète, ni possibilité de restauration automatique.');
    if (resultat.absents) { console.error('Attention : des originaux sont absents de cette archive.'); process.exitCode = 3; }
  } catch {
    console.error('Contrôle impossible : fichier inaccessible, invalide, non pris en charge ou corrompu.');
    process.exitCode = 1;
  } finally { if (file) await file.close(); }
}
