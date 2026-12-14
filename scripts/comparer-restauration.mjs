#!/usr/bin/env node
import { comparerRestauration } from './lib/comparer-restauration.mjs';

if (process.argv.length !== 4) {
  console.error('Usage : node scripts/comparer-restauration.mjs DOSSIER_REFERENCE DOSSIER_RESTAURE');
  process.exitCode = 2;
} else {
  try {
    const r = await comparerRestauration(process.argv[2], process.argv[3]);
    console.log(`Conformes : ${r.conformes} ; absents : ${r.absents} ; supplémentaires : ${r.supplementaires} ; différents : ${r.differents}.`);
    console.log('Comparaison locale uniquement : ne prouve ni authenticité, ni exhaustivité de la source, ni restauration cloud.');
    if (r.absents || r.supplementaires || r.differents) process.exitCode = 3;
  } catch {
    console.error('Contrôle impossible : répertoires inaccessibles, non conformes ou modifiés pendant la lecture.');
    process.exitCode = 1;
  }
}
