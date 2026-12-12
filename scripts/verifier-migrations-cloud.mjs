#!/usr/bin/env node
import { open, readFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

// Comparaison hors ligne de l'historique exporté, sans connexion ni modification.
const repertoire = 'backend/supabase/migrations';
const fichierMigration = /^(\d{14})_([a-z0-9_]+)\.sql$/;
const empreinte = /^[0-9a-f]{32}$/;

export async function comparerMigrations(snapshot, dossier = repertoire) {
  if (!Array.isArray(snapshot) || !snapshot.length || snapshot.length > 1000) throw new Error('Historique invalide.');
  const local = new Map(), distant = new Map();
  const noms = await readdir(dossier);
  for (const fichier of noms) {
    if (!fichier.endsWith('.sql')) continue;
    const match = fichierMigration.exec(fichier); if (!match || local.has(match[1])) throw new Error('Fichiers de migration invalides.');
    const contenu = (await readFile(join(dossier, fichier), 'utf8')).replace(/^[ \n\r\t]+|[ \n\r\t]+$/g,'');
    local.set(match[1], { name:match[2], md5:createHash('md5').update(contenu).digest('hex') });
  }
  if (!local.size) throw new Error('Fichiers de migration absents.');
  for (const item of snapshot) {
    if (!item || typeof item !== 'object' || Array.isArray(item) || typeof item.version !== 'string' || !/^\d{14}$/.test(item.version) || typeof item.name !== 'string' || !/^[a-z0-9_]+$/.test(item.name) || typeof item.md5 !== 'string' || !empreinte.test(item.md5) || distant.has(item.version)) throw new Error('Historique invalide.');
    distant.set(item.version, { name:item.name, md5:item.md5 });
  }
  const derniere = [...distant.keys()].sort().at(-1) ?? '';
  const manqueDistant=[], manqueLocal=[], differents=[];
  for (const [version, item] of local) {
    const remote=distant.get(version);
    if (!remote) manqueDistant.push({version,name:item.name,anterieure:version<derniere});
    else if (remote.name!==item.name || remote.md5!==item.md5) differents.push(version);
  }
  for (const version of distant.keys()) if(!local.has(version)) manqueLocal.push(version);
  manqueDistant.sort((a,b)=>a.version.localeCompare(b.version));manqueLocal.sort();differents.sort();
  return {manqueDistant,manqueLocal,differents};
}

async function chargerHistorique(chemin) {
  const f=await open(chemin,'r');
  try {const stat=await f.stat();if(!stat.isFile()||stat.size<2||stat.size>2*1024*1024)throw new Error();
    const data=Buffer.alloc(stat.size);let pos=0;while(pos<data.length){const {bytesRead}=await f.read(data,pos,data.length-pos,pos);if(!bytesRead)throw new Error();pos+=bytesRead;}
    const apres=await f.stat();if(apres.size!==stat.size||apres.mtimeMs!==stat.mtimeMs||apres.ctimeMs!==stat.ctimeMs)throw new Error();
    return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data));
  } finally {await f.close();}
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  if (process.argv.length!==3) {console.error('Usage : node scripts/verifier-migrations-cloud.mjs HISTORIQUE.json');process.exitCode=2;}
  else try {
    const resultat=await comparerMigrations(await chargerHistorique(process.argv[2]));
    for(const m of resultat.manqueDistant)console.log(`Non appliquée : ${m.version}_${m.name}${m.anterieure?' (antérieure au dernier historique distant)':''}`);
    for(const v of resultat.manqueLocal)console.log(`Absente du dépôt : ${v}`);
    for(const v of resultat.differents)console.log(`Nom ou texte différent (format ou contenu) : ${v}`);
    if(resultat.manqueDistant.length||resultat.manqueLocal.length||resultat.differents.length){console.log('Écarts détectés. Ne pas appliquer automatiquement sans revue des dépendances et sauvegarde.');process.exitCode=3;}
    else console.log('Historique et empreintes identiques pour les migrations présentes.');
    console.log('Comparaison de l’historique uniquement : ne vérifie ni le schéma effectif, ni les données, ni les droits.');
  } catch {console.error('Historique inaccessible ou invalide. Aucune modification effectuée.');process.exitCode=1;}
}
