#!/usr/bin/env node
import { constants } from 'node:fs';
import { lstat, open } from 'node:fs/promises';
import { verifierInventaireRestauration } from './lib/comparer-restauration.mjs';

const identique = (a,b) => a.dev===b.dev && a.ino===b.ino && a.size===b.size && a.mtimeMs===b.mtimeMs && a.ctimeMs===b.ctimeMs;
if (process.argv.length !== 4) {
  console.error('Usage : node scripts/verifier-inventaire-restauration.mjs INVENTAIRE.json DOSSIER'); process.exitCode=2;
} else {
  let f;
  try {
    const avant=await lstat(process.argv[2]);
    if (!avant.isFile() || avant.isSymbolicLink() || avant.size<2 || avant.size>1024*1024) throw new Error();
    f=await open(process.argv[2],constants.O_RDONLY|constants.O_NOFOLLOW);
    if (!identique(avant,await f.stat())) throw new Error();
    const bytes=Buffer.alloc(avant.size); let pos=0;
    while(pos<bytes.length){const {bytesRead}=await f.read(bytes,pos,bytes.length-pos,pos);if(!bytesRead)throw new Error();pos+=bytesRead;}
    if (!identique(avant,await f.stat()) || !identique(avant,await lstat(process.argv[2]))) throw new Error();
    const inventaire=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
    const r=await verifierInventaireRestauration(inventaire,process.argv[3]);
    console.log(`Conformes : ${r.conformes} ; absents : ${r.absents} ; supplémentaires : ${r.supplementaires} ; différents : ${r.differents}.`);
    console.log('Contrôle local : ne prouve ni authenticité, ni exhaustivité de l’inventaire, ni restauration cloud.');
    if(r.absents||r.supplementaires||r.differents)process.exitCode=3;
  } catch { console.error('Contrôle impossible : inventaire ou répertoire invalide, inaccessible ou modifié.');process.exitCode=1; }
  finally {if(f)await f.close();}
}
