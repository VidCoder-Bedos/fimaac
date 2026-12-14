#!/usr/bin/env node
import { open, realpath } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { creerInventaireRestauration } from './lib/comparer-restauration.mjs';

if (process.argv.length !== 4) {
  console.error('Usage : node scripts/creer-inventaire-restauration.mjs DOSSIER INVENTAIRE_NOUVEAU.json');
  process.exitCode = 2;
} else {
  let f, creation = false;
  try {
    const dossier = await realpath(process.argv[2]);
    const destination = resolve(process.argv[3]);
    // Ne pas ajouter l'inventaire au jeu plat que l'on cherche à figer.
    if (await realpath(dirname(destination)) === dossier) throw new Error();
    const inventaire = await creerInventaireRestauration(process.argv[2]);
    // Création exclusive : ne jamais remplacer un inventaire existant ou un lien.
    f = await open(destination, 'wx', 0o600);
    creation = true;
    await f.writeFile(JSON.stringify(inventaire) + '\n', 'utf8');
    await f.sync();
    await f.close(); f = undefined;
    console.log(`Inventaire local créé : ${inventaire.documents.length} fichiers.`);
    console.log('Contient des identifiants : protéger ce fichier. Ne prouve ni provenance ni exhaustivité.');
  } catch {
    console.error('Création impossible : entrée ou destination invalide, inaccessible ou modifiée.');
    if (creation) console.error('Un inventaire incomplet peut subsister ; le vérifier et le supprimer manuellement avant un nouvel essai.');
    process.exitCode = 1;
  } finally { if (f) await f.close().catch(() => {}); }
}
