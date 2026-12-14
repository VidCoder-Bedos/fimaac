import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { createHash } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { exporterOriginauxSession } from '../exportOriginauxSession';
import { verifierSecours } from '../../../scripts/lib/verifier-secours.mjs';

const sha = (s: string) => createHash('sha256').update(s).digest('hex');
async function archive(opts: { absent?: boolean; digest?: string; supplement?: boolean } = {}) {
  const zip = new JSZip(); zip.file('originaux/000001', 'abc');
  if (opts.supplement) zip.file('originaux/000002', 'extra');
  const documents: unknown[] = [{ documentId: '1', nomDeclare: 'facture.pdf', tailleDeclaree: 3, statut: 'inclus', chemin: 'originaux/000001', tailleOctets: 3, sha256: opts.digest ?? sha('abc') }];
  if (opts.absent) documents.push({ documentId: '2', nomDeclare: 'manquant', tailleDeclaree: 4, statut: 'absent' });
  zip.file('inventaire.json', JSON.stringify({ version: 1, companyId: 'entreprise', documents }));
  return zip.generateAsync({ type: 'nodebuffer', compression: 'STORE' });
}
describe('Contrôle hors ligne des archives de secours', () => {
  it('accepte une archive produite par le véritable exporteur', async () => {
    const fichier = new File(['abc'], 'facture.pdf');
    const sortie = await exporterOriginauxSession('dossier', [{ id: '1', companyId: 'dossier', name: 'facture.pdf', size: 3 }, { id: '2', companyId: 'dossier', name: 'absent', size: 4 }], id => id === '1' ? fichier : null);
    expect(verifierSecours(Buffer.from(sortie.archive!))).toEqual({ inclus: 1, absents: 1, octets: 3 });
  });
  it('vérifie les octets et signale les absents sans extraction', async () => {
    expect(verifierSecours(await archive({ absent: true }))).toEqual({ inclus: 1, absents: 1, octets: 3 });
  });
  it('rejette empreinte incorrecte et fichier supplémentaire', async () => {
    const wrong = await archive({ digest: '0'.repeat(64) }); expect(() => verifierSecours(wrong)).toThrow();
    const extra = await archive({ supplement: true }); expect(() => verifierSecours(extra)).toThrow();
  });
  it('commande hors ligne : codes distincts pour archive complète, incomplète et corrompue', async () => {
    const dossier = await mkdtemp(join(tmpdir(), 'fimaac-test-')); const fichier = join(dossier, 'copie.zip');
    const run = () => spawnSync(process.execPath, ['scripts/verifier-secours.mjs', fichier], { encoding: 'utf8' });
    try {
      await writeFile(fichier, await archive()); expect(run().status).toBe(0);
      await writeFile(fichier, await archive({ absent: true })); expect(run().status).toBe(3);
      await writeFile(fichier, 'invalide'); expect(run().status).toBe(1);
      expect(spawnSync(process.execPath, ['scripts/verifier-secours.mjs']).status).toBe(2);
    } finally { await rm(dossier, { recursive: true, force: true }); }
  });
  it('rejette troncature, corruption et données cachées', async () => {
    const zip = await archive();
    expect(() => verifierSecours(zip.subarray(0, zip.length - 1))).toThrow();
    const altered = Buffer.from(zip); const idx = altered.indexOf(Buffer.from('abc')); altered[idx] ^= 1;
    expect(() => verifierSecours(altered)).toThrow();
    expect(() => verifierSecours(Buffer.concat([Buffer.from('X'), zip]))).toThrow();
  });
});
