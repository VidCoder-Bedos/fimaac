import { afterEach, describe, expect, it } from 'vitest';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { comparerMigrations } from '../../../scripts/verifier-migrations-cloud.mjs';
const dossiers:string[]=[];
async function fixture() {const d=await mkdtemp(join(tmpdir(),'fimaac-migrations-'));dossiers.push(d);await writeFile(join(d,'20260101000000_premiere.sql'),'select 1;\n');await writeFile(join(d,'20260102000000_seconde.sql'),'select 2;\n');return d;}
const hash=(s:string)=>createHash('md5').update(s).digest('hex');
afterEach(async()=>{await Promise.all(dossiers.splice(0).map(d=>rm(d,{recursive:true,force:true})));});
describe('Comparaison hors ligne des migrations',()=>{
 it('signale les migrations antérieures au dernier historique, les absences et les modifications',async()=>{
  const d=await fixture();const result=await comparerMigrations([{version:'20260101000000',name:'premiere',md5:hash('select 1;')},{version:'20260103000000',name:'autre',md5:hash('') }],d);
  expect(result).toEqual({manqueDistant:[{version:'20260102000000',name:'seconde',anterieure:true}],manqueLocal:['20260103000000'],differents:[]});
  const mismatch=await comparerMigrations([{version:'20260101000000',name:'premiere',md5:hash('different')},{version:'20260102000000',name:'autre',md5:hash('select 2;')}],d);
  expect(mismatch.differents).toEqual(['20260101000000','20260102000000']);
 });
 it('accepte une correspondance exacte et refuse doublons ou historiques sans empreinte',async()=>{
  const d=await fixture();const rows=[{version:'20260101000000',name:'premiere',md5:hash('select 1;')},{version:'20260102000000',name:'seconde',md5:hash('select 2;')}];
  expect(await comparerMigrations(rows,d)).toEqual({manqueDistant:[],manqueLocal:[],differents:[]});
  await expect(comparerMigrations([],d)).rejects.toThrow();await expect(comparerMigrations([...rows,rows[0]],d)).rejects.toThrow();await expect(comparerMigrations([{version:'20260101000000',name:'premiere'}],d)).rejects.toThrow();
 });
 it('rend un code d’usage distinct sans accès réseau',()=>{const r=spawnSync(process.execPath,['scripts/verifier-migrations-cloud.mjs'],{encoding:'utf8'});expect(r.status).toBe(2);expect(r.stderr).toContain('Usage');});
});
