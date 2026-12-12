import { afterEach, describe, expect, it } from 'vitest';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { comparerTexte } from '../../../scripts/diff-migration-cloud.mjs';
const dirs: string[] = [];
const row = {version:'20260101000000', name:'test', statements:['select 1;\n']};
async function setup() { const d = await mkdtemp(join(tmpdir(), 'diff-mig-test-')); dirs.push(d); await writeFile(join(d, '20260101000000_test.sql'), 'select 1;\n'); return d; }
afterEach(async () => { await Promise.all(dirs.splice(0).map(d => rm(d, {recursive:true, force:true}))); });
describe('Diff textuel local des migrations', () => {
  it('compare sans masquer espaces, commentaires ou changements de nom', async () => {
    const d = await setup();
    expect(await comparerTexte([row], row.version, d)).toMatchObject({differents:false, sortie:''});
    const changed = await comparerTexte([{...row, statements:['-- commentaire\nselect 2;\n']}], row.version, d);
    expect(changed.differents).toBe(true); expect(changed.sortie).toContain('-select 2;'); expect(changed.sortie).toContain('+select 1;');
    expect((await comparerTexte([{...row, name:'autre'}], row.version, d)).differents).toBe(true);
  });
  it('refuse duplicats, versions invalides, contrôles et fichiers ambigus', async () => {
    const d=await setup();
    await expect(comparerTexte([row,row],row.version,d)).rejects.toThrow();
    await expect(comparerTexte([row],'../../x',d)).rejects.toThrow();
    await expect(comparerTexte([{...row,statements:['\x1b[2J']}],row.version,d)).rejects.toThrow();
    await expect(comparerTexte([{...row,name:['test']}],row.version,d)).rejects.toThrow();
    await writeFile(join(d,'20260101000000_autre.sql'),'select 1;');
    await expect(comparerTexte([row],row.version,d)).rejects.toThrow();
  });
  it('renvoie des codes distincts pour un export et un diff réel', async () => {
    const d = await setup(); const snapshot = join(d, 'snapshot.json');
    const f = '20261210232135';
    const contenu = await readFile('backend/supabase/migrations/20261210232135_socle_organisations.sql', 'utf8');
    await writeFile(snapshot, JSON.stringify([{version:f, name:'socle_organisations', statements:[contenu]}]));
    const args=['scripts/diff-migration-cloud.mjs',snapshot,f];
    expect(spawnSync(process.execPath,args,{encoding:'utf8'}).status).toBe(0);
    await writeFile(snapshot, JSON.stringify([{version:f, name:'socle_organisations', statements:['select 0;']} ]));
    const r=spawnSync(process.execPath,args,{encoding:'utf8'}); expect(r.status).toBe(3); expect(r.stdout).toContain('-select 0;');
  });
  it('indique une erreur d’usage sans réseau', () => {
    const r=spawnSync(process.execPath,['scripts/diff-migration-cloud.mjs'],{encoding:'utf8'});
    expect(r.status).toBe(2); expect(r.stderr).toContain('Usage');
  });
});
