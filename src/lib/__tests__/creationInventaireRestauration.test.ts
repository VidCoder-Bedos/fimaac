import {afterEach,describe,expect,it} from 'vitest';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {mkdtemp,mkdir,readFile,rm,stat,symlink,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {creerInventaireRestauration,verifierInventaireRestauration} from '../../../scripts/lib/comparer-restauration.mjs';

const id1='11111111-1111-4111-8111-111111111111',id2='22222222-2222-4222-8222-222222222222';
const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
const dossiers:string[]=[];
async function fixture(){const root=await mkdtemp(join(tmpdir(),'fimaac-creation-inv-'));dossiers.push(root);const source=join(root,'source');await mkdir(source);return {root,source};}
afterEach(async()=>{await Promise.all(dossiers.splice(0).map(d=>rm(d,{recursive:true,force:true})));});
describe('Création locale d’un inventaire de restauration',()=>{
 it('calcule des empreintes ordonnées et compatibles avec le vérificateur',async()=>{
  const {source}=await fixture();await writeFile(join(source,id2),'é');await writeFile(join(source,id1),'abc');
  const inventaire=await creerInventaireRestauration(source);
  expect(inventaire).toEqual({version:1,documents:[{id:id1,taille:3,sha256:hash('abc')},{id:id2,taille:2,sha256:hash('é')}]});
  expect(await verifierInventaireRestauration(inventaire,source)).toMatchObject({conformes:2,absents:0,supplementaires:0,differents:0});
  await writeFile(join(source,id1),'abd');expect((await verifierInventaireRestauration(inventaire,source)).differents).toBe(1);
 });
 it('refuse un répertoire vide, un nom non conforme et un lien',async()=>{
  const {source,root}=await fixture();await expect(creerInventaireRestauration(source)).rejects.toThrow();
  await writeFile(join(source,'fichier.txt'),'x');await expect(creerInventaireRestauration(source)).rejects.toThrow();
  await rm(join(source,'fichier.txt'));await writeFile(join(root,'cible'),'abc');await symlink(join(root,'cible'),join(source,id1));
  await expect(creerInventaireRestauration(source)).rejects.toThrow();
 });
 it('crée un fichier privé sans écrasement, ne divulgue pas les identifiants et refuse la source comme destination',async()=>{
  const {root,source}=await fixture();await writeFile(join(source,id1),'abc');const script=join(process.cwd(),'scripts/creer-inventaire-restauration.mjs');const out=join(root,'inventaire.json');
  const run=(dest:string)=>spawnSync(process.execPath,[script,source,dest],{encoding:'utf8'});
  let r=run(out);expect(r.status).toBe(0);expect(r.stdout).not.toContain(id1);expect((await stat(out)).mode&0o077).toBe(0);
  const saved=await readFile(out,'utf8');expect(JSON.parse(saved).documents[0].sha256).toBe(hash('abc'));
  r=run(out);expect(r.status).toBe(1);expect(await readFile(out,'utf8')).toBe(saved);
  expect(run(join(source,'inventaire.json')).status).toBe(1);
  const lien=join(root,'lien.json');await symlink(out,lien);expect(run(lien).status).toBe(1);expect(await readFile(out,'utf8')).toBe(saved);
  expect(spawnSync(process.execPath,[script]).status).toBe(2);
 });
});
