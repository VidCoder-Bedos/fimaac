import { afterEach, describe, expect, it } from 'vitest';
import { mkdtemp, mkdir, rm, writeFile, symlink, copyFile, link } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { comparerRestauration } from '../../../scripts/lib/comparer-restauration.mjs';

const id1='11111111-1111-4111-8111-111111111111', id2='22222222-2222-4222-8222-222222222222', id3='33333333-3333-4333-8333-333333333333';
const dossiers:string[]=[];
async function fixture() { const root=await mkdtemp(join(tmpdir(),'fimaac-restore-'));dossiers.push(root);const a=join(root,'source'),b=join(root,'restore');await mkdir(a);await mkdir(b);return {a,b}; }
afterEach(async()=>{await Promise.all(dossiers.splice(0).map(d=>rm(d,{recursive:true,force:true})));});
describe('Comparaison locale de restauration',()=>{
 it('compare les octets sans écriture et signale les écarts par catégorie',async()=>{
  const {a,b}=await fixture();await writeFile(join(a,id1),'un');await writeFile(join(a,id2),'deux');await writeFile(join(b,id1),'un');await writeFile(join(b,id3),'trois');
  expect(await comparerRestauration(a,b)).toEqual({conformes:1,absents:1,supplementaires:1,differents:0,octetsReference:6,octetsRestaures:7});
  await writeFile(join(b,id1),'UN');expect((await comparerRestauration(a,b)).differents).toBe(1);
 });
 it('exerce une copie synthétique distincte et détecte une restauration vide ou altérée',async()=>{
  const {a,b}=await fixture();await writeFile(join(a,id1),Buffer.from([0,1,2,255]));await writeFile(join(a,id2),'facture synthétique');
  expect((await comparerRestauration(a,b)).absents).toBe(2);
  await copyFile(join(a,id1),join(b,id1));await copyFile(join(a,id2),join(b,id2));
  expect(await comparerRestauration(a,b)).toMatchObject({conformes:2,absents:0,differents:0,supplementaires:0});
  await writeFile(join(b,id1),Buffer.from([0,1,3,255]));expect((await comparerRestauration(a,b)).differents).toBe(1);
 });
 it('refuse dossiers vides, identiques, noms arbitraires et liens symboliques',async()=>{
  const {a,b}=await fixture();await expect(comparerRestauration(a,b)).rejects.toThrow();
  await writeFile(join(a,id1),'x');await writeFile(join(b,id1),'x');await expect(comparerRestauration(a,a)).rejects.toThrow();
  await writeFile(join(a,'autre'),'x');await expect(comparerRestauration(a,b)).rejects.toThrow();await rm(join(a,'autre'));
  await rm(join(b,id1));await symlink(join(a,id1),join(b,id1));await expect(comparerRestauration(a,b)).rejects.toThrow();
 });
 it('refuse une fausse copie réalisée par lien physique',async()=>{
  const {a,b}=await fixture();await writeFile(join(a,id1),'x');await link(join(a,id1),join(b,id1));
  await expect(comparerRestauration(a,b)).rejects.toThrow();
 });
 it('offre des codes de sortie distincts sans afficher les identifiants',async()=>{
  const {a,b}=await fixture();await writeFile(join(a,id1),'x');await writeFile(join(b,id1),'x');
  const script=join(process.cwd(),'scripts/comparer-restauration.mjs');const ok=execFileSync(process.execPath,[script,a,b],{encoding:'utf8'});expect(ok).toContain('Conformes : 1');expect(ok).not.toContain(id1);
  await writeFile(join(b,id1),'y');expect(spawnSync(process.execPath,[script,a,b]).status).toBe(3);
  expect(spawnSync(process.execPath,[script]).status).toBe(2);
 });
});
