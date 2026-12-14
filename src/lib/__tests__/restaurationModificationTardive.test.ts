import {afterEach,describe,expect,it,vi} from 'vitest';
import {mkdtemp,mkdir,rm,utimes,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {comparerRestauration,creerInventaireRestauration,verifierInventaireRestauration} from '../../../scripts/lib/comparer-restauration.mjs';

const interception=vi.hoisted(()=>({avantOuverture:null as null|((path:string)=>Promise<void>)}));
vi.mock('node:fs/promises',async(importOriginal)=>{
 const original=await importOriginal<typeof import('node:fs/promises')>();
 return {...original,open:async(...args:Parameters<typeof original.open>)=>{
  await interception.avantOuverture?.(String(args[0]));return original.open(...args);
 }};
});
const id1='11111111-1111-4111-8111-111111111111',id2='22222222-2222-4222-8222-222222222222';
const dirs:string[]=[];
async function fixture(){const root=await mkdtemp(join(tmpdir(),'fimaac-restauration-course-'));dirs.push(root);const source=join(root,'source'),copie=join(root,'copie');await mkdir(source);await mkdir(copie);for(const d of [source,copie]){await writeFile(join(d,id1),'abc');await writeFile(join(d,id2),'xyz');}return {source,copie};}
afterEach(async()=>{interception.avantOuverture=null;await Promise.all(dirs.splice(0).map(d=>rm(d,{recursive:true,force:true})));});
function modifierAvant(second:string,premier:string){interception.avantOuverture=async path=>{if(path===second){interception.avantOuverture=null;await writeFile(premier,'abd');await utimes(premier,new Date('2001-01-01T00:00:00Z'),new Date('2001-01-01T00:00:00Z'));}};}
describe('Restauration : modification après hachage',()=>{
 it('refuse la comparaison si la référence change après sa lecture',async()=>{
  const {source,copie}=await fixture();modifierAvant(join(copie,id1),join(source,id1));
  await expect(comparerRestauration(source,copie)).rejects.toThrow();
 });
 it('refuse la création d’inventaire si un premier fichier change pendant la lecture du second',async()=>{
  const {source}=await fixture();modifierAvant(join(source,id2),join(source,id1));
  await expect(creerInventaireRestauration(source)).rejects.toThrow();
 });
 it('refuse la vérification si un fichier contrôlé change avant la fin du contrôle',async()=>{
  const {source}=await fixture();const inventaire=await creerInventaireRestauration(source);modifierAvant(join(source,id2),join(source,id1));
  await expect(verifierInventaireRestauration(inventaire,source)).rejects.toThrow();
 });
});
