import { constants } from 'node:fs';
import { lstat, open, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

// Comparaison locale en lecture seule, destinée à un exercice isolé et figé.
// Les noms opaques sont des identifiants de documents, pas des chemins Storage.
const nomValide = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const maxFichiers = 1000, maxFichier = 50 * 1024 * 1024, maxTotal = 1024 * 1024 * 1024;
const erreur = () => { throw new Error('Répertoire inaccessible, non conforme ou modifié pendant le contrôle.'); };
const identique = (a, b) => a.dev === b.dev && a.ino === b.ino && a.size === b.size && a.mtimeNs === b.mtimeNs && a.ctimeNs === b.ctimeNs;

async function lister(dossier, videAutorise = false) {
  const stat = await lstat(dossier, { bigint: true });
  if (!stat.isDirectory() || stat.isSymbolicLink()) erreur();
  const noms = (await readdir(dossier)).sort();
  if ((!videAutorise && !noms.length) || noms.length > maxFichiers || noms.some(n => !nomValide.test(n))) erreur();
  return { stat, noms };
}

async function empreinte(dossier, nom) {
  const chemin = join(dossier, nom);
  const avant = await lstat(chemin, { bigint: true });
  if (!avant.isFile() || avant.isSymbolicLink() || avant.size < 1 || avant.size > maxFichier) erreur();
  // O_NOFOLLOW empêche le suivi d'un lien en dernière composante.
  const f = await open(chemin, constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    if (!identique(avant, await f.stat({ bigint: true }))) erreur();
    const h = createHash('sha256'), buf = Buffer.allocUnsafe(64 * 1024), taille = Number(avant.size);
    let lu = 0;
    while (lu < taille) {
      const { bytesRead } = await f.read(buf, 0, Math.min(buf.length, taille - lu), lu);
      if (!bytesRead) erreur();
      h.update(buf.subarray(0, bytesRead)); lu += bytesRead;
    }
    if (!identique(avant, await f.stat({ bigint: true })) || !identique(avant, await lstat(chemin, { bigint: true }))) erreur();
    buf.fill(0);
    return { size: lu, sha256: h.digest('hex'), inode: `${avant.dev}:${avant.ino}`, etat: avant, chemin };
  } finally { await f.close(); }
}

// Une modification en place après la lecture d'un fichier ne change pas
// nécessairement les métadonnées du répertoire : les revérifier séparément.
async function verifierEtats(fichiers) {
  for (const fichier of fichiers) {
    const etat = await lstat(fichier.chemin, { bigint: true });
    if (!etat.isFile() || etat.isSymbolicLink() || !identique(fichier.etat, etat)) erreur();
  }
}

/** Compare intégralement deux jeux locaux ; ne crée et ne modifie aucun fichier. */
export async function comparerRestauration(reference, restaure) {
  const a = await lister(reference), b = await lister(restaure, true);
  if (a.stat.dev === b.stat.dev && a.stat.ino === b.stat.ino) erreur();
  const ensA = new Set(a.noms), ensB = new Set(b.noms);
  let absents = 0, supplementaires = 0, differents = 0, conformes = 0, totalA = 0, totalB = 0;
  const inodesA = new Set(), inodesB = new Set(), fichiers = [];
  for (const nom of a.noms) {
    const x = await empreinte(reference, nom); fichiers.push(x); totalA += x.size; inodesA.add(x.inode);
    if (totalA > maxTotal) erreur();
    if (!ensB.has(nom)) { absents++; continue; }
    const y = await empreinte(restaure, nom); fichiers.push(y); totalB += y.size; inodesB.add(y.inode);
    if (totalB > maxTotal) erreur();
    if (x.size === y.size && x.sha256 === y.sha256) conformes++; else differents++;
  }
  for (const nom of b.noms) if (!ensA.has(nom)) {
    const x = await empreinte(restaure, nom); fichiers.push(x); totalB += x.size; inodesB.add(x.inode);
    if (totalB > maxTotal) erreur();
    supplementaires++;
  }
  // Un lien physique commun n'est pas une copie de restauration indépendante.
  if ([...inodesA].some(id => inodesB.has(id))) erreur();
  const finA = await lister(reference), finB = await lister(restaure, true);
  if (!identique(a.stat, finA.stat) || !identique(b.stat, finB.stat) || a.noms.join(',') !== finA.noms.join(',') || b.noms.join(',') !== finB.noms.join(',')) erreur();
  await verifierEtats(fichiers);
  return { conformes, absents, supplementaires, differents, octetsReference: totalA, octetsRestaures: totalB };
}

/** Construit un inventaire d'octets locaux, sans écrire ni contacter le cloud. */
export async function creerInventaireRestauration(dossier) {
  const avant = await lister(dossier);
  const documents = [], fichiers = []; let total = 0;
  for (const id of avant.noms) {
    const fichier = await empreinte(dossier, id); fichiers.push(fichier);
    total += fichier.size; if (total > maxTotal) erreur();
    documents.push({ id, taille: fichier.size, sha256: fichier.sha256 });
  }
  const apres = await lister(dossier);
  if (!identique(avant.stat, apres.stat) || avant.noms.join(',') !== apres.noms.join(',')) erreur();
  await verifierEtats(fichiers);
  return { version: 1, documents };
}

/** Vérifie un inventaire d'exercice contre des fichiers locaux sans écriture. */
export async function verifierInventaireRestauration(inventaire, dossier) {
  if (!inventaire || typeof inventaire !== 'object' || Array.isArray(inventaire)
      || Object.keys(inventaire).sort().join(',') !== 'documents,version' || inventaire.version !== 1
      || !Array.isArray(inventaire.documents) || !inventaire.documents.length || inventaire.documents.length > maxFichiers) erreur();
  const attendus = new Map(); let octetsAttendus = 0;
  for (const d of inventaire.documents) {
    if (!d || typeof d !== 'object' || Array.isArray(d) || Object.keys(d).sort().join(',') !== 'id,sha256,taille'
        || typeof d.id !== 'string' || !nomValide.test(d.id) || attendus.has(d.id)
        || !Number.isSafeInteger(d.taille) || d.taille < 1 || d.taille > maxFichier
        || typeof d.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(d.sha256)) erreur();
    octetsAttendus += d.taille; if (octetsAttendus > maxTotal) erreur();
    attendus.set(d.id, d);
  }
  const avant = await lister(dossier, true), presents = new Set(avant.noms);
  let conformes = 0, absents = 0, supplementaires = 0, differents = 0, octetsLus = 0;
  const fichiers = [];
  for (const [id] of attendus) if (!presents.has(id)) absents++;
  for (const id of avant.noms) {
    const fichier = await empreinte(dossier, id); fichiers.push(fichier); octetsLus += fichier.size; if (octetsLus > maxTotal) erreur();
    const attendu = attendus.get(id);
    if (!attendu) supplementaires++;
    else if (attendu.taille === fichier.size && attendu.sha256 === fichier.sha256) conformes++;
    else differents++;
  }
  const apres = await lister(dossier, true);
  if (!identique(avant.stat, apres.stat) || avant.noms.join(',') !== apres.noms.join(',')) erreur();
  await verifierEtats(fichiers);
  return { conformes, absents, supplementaires, differents, octetsAttendus, octetsLus };
}
