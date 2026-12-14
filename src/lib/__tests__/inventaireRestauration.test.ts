import { afterEach, describe, expect, it } from 'vitest';
import { mkdtemp, mkdir, rm, symlink, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { verifierInventaireRestauration } from '../../../scripts/lib/comparer-restauration.mjs';
const id1='11111111-1111-4111-8111-111111111111',id2='22222222-2222-4222-8222-222222222222',id3='33333333-3333-4333-8333-333333333333';
const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
const entree=(id:string,s:string)=>({id,taille:Buffer.byteLength(s),sha256:hash(s)});
const dirs:string[]=[];
async function fixture(){const root=await mkdtemp(join(tmpdir(),'fimaac-inventaire-'));dirs.push(root);const fichiers=join(root,'fichiers');await mkdir(fichiers);return {root,fichiers};}
afterEach(async()=>{await Promise.all(dirs.splice(0).map(x=>rm(x,{recursive:true,force:true})));});
describe('Inventaire de restauration synthétique',()=>{
 it('distingue octets conformes, altérés, manquants et supplémentaires',async()=>{
  const {fichiers}=await fixture();const inv={version:1,documents:[entree(id1,'abc'),entree(id2,'deux')]};
  await writeFile(join(fichiers,id1),'abc');expect(await verifierInventaireRestauration(inv,fichiers)).toEqual({conformes:1,absents:1,supplementaires:0,differents:0,octetsAttendus:7,octetsLus:3});
  await writeFile(join(fichiers,id2),'deux');expect((await verifierInventaireRestauration(inv,fichiers)).conformes).toBe(2);
  await writeFile(join(fichiers,id1),'abd');await writeFile(join(fichiers,id3),'x');expect(await verifierInventaireRestauration(inv,fichiers)).toMatchObject({conformes:1,absents:0,differents:1,supplementaires:1});
 });
 it('rejette les inventaires vides, ambigus, invalides, dépassant les limites ou de format inattendu',async()=>{
  const {fichiers}=await fixture();const bon=entree(id1,'abc');
  for(const inv of [null,{}, {version:2,documents:[bon]}, {version:1,documents:[]}, {version:1,documents:[bon,bon]}, {version:1,documents:[{...bon,id:'../etc'}]}, {version:1,documents:[{...bon,taille:0}]}, {version:1,documents:[{...bon,taille:50*1024*1024+1}]}, {version:1,documents:[{...bon,sha256:hash('abc').toUpperCase()}]}, {version:1,documents:[{...bon,extra:1}]}]) await expect(verifierInventaireRestauration(inv,fichiers)).rejects.toThrow();
 });
 it('refuse les chemins inattendus et les liens symboliques',async()=>{
  const {root,fichiers}=await fixture();const inv={version:1,documents:[entree(id1,'abc')]};
  await writeFile(join(root,'cible'),'abc');await symlink(join(root,'cible'),join(fichiers,id1));await expect(verifierInventaireRestauration(inv,fichiers)).rejects.toThrow();
  await rm(join(fichiers,id1));await writeFile(join(fichiers,'non-uuid'),'x');await expect(verifierInventaireRestauration(inv,fichiers)).rejects.toThrow();
 });
 it('propose des codes de sortie distincts sans divulguer les identifiants',async()=>{
  const {root,fichiers}=await fixture();const json=join(root,'inventaire.json');await writeFile(json,JSON.stringify({version:1,documents:[entree(id1,'abc')]}));await writeFile(join(fichiers,id1),'abc');
  const script=join(process.cwd(),'scripts/verifier-inventaire-restauration.mjs');const run=()=>spawnSync(process.execPath,[script,json,fichiers],{encoding:'utf8'});
  let r=run();expect(r.status).toBe(0);expect(r.stdout).toContain('Conformes : 1');expect(r.stdout).not.toContain(id1);
  await writeFile(join(fichiers,id1),'abd');expect(run().status).toBe(3);await writeFile(json,'{malformé');expect(run().status).toBe(1);expect(spawnSync(process.execPath,[script]).status).toBe(2);
 });
});
