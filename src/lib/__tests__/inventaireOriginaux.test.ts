import { describe, expect, it } from 'vitest';
import { compterInventaireOriginaux } from '../../../backend/supabase/server/inventaireOriginaux';
const identifiant = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const document = (n: number) => ({ cursor_key: `d:${identifiant(n)}`, finding: 'document_sans_objet', document_id: identifiant(n), object_id: null });
const objet = (n: number) => ({ cursor_key: `o:${identifiant(n)}`, finding: 'reservation_active', document_id: null, object_id: identifiant(n) });

describe('Agrégation de l’inventaire des originaux', () => {
  it('compte les pages ordonnées sans conserver les identifiants', async () => {
    const premiere = Array.from({ length: 100 }, (_, i) => document(i));
    const appels: string[] = [];
    const resultat = await compterInventaireOriginaux(async (apres, limite) => { appels.push(apres); expect(limite).toBe(100); return appels.length === 1 ? premiere : [objet(1)]; });
    expect(appels).toEqual(['', premiere[99].cursor_key]); expect(resultat.total).toBe(101);
    expect(resultat.comptes.document_sans_objet).toBe(100); expect(resultat.comptes.reservation_active).toBe(1);
    expect(JSON.stringify(resultat)).not.toContain(identifiant(1));
  });
  it('exige une page vide de confirmation si la dernière page est pleine', async () => {
    const pleine = Array.from({ length: 100 }, (_, i) => document(i));
    await expect(compterInventaireOriginaux(async () => pleine, { maxPages: 1 })).rejects.toThrow('incomplet');
  });
  it('refuse les pages non ordonnées, doublons, mauvais états et incohérences', async () => {
    for (const page of [[document(2), document(1)], [document(1), document(1)], [{ ...document(1), finding: 'reservation_active' }], [{ ...objet(1), document_id: identifiant(2) }], [{ ...document(1), object_id: identifiant(2) }], [{ ...document(1), finding: 'inconnu' }], [null], {}, Array(101).fill(document(1))]) {
      await expect(compterInventaireOriginaux(async () => page)).rejects.toThrow('invalide');
    }
  });
  it('ne donne pas de rapport partiel sur erreur ou annulation', async () => {
    const controle = new AbortController();
    await expect(compterInventaireOriginaux(async () => { controle.abort(); return []; }, { signal: controle.signal })).rejects.toThrow('annulé');
    await expect(compterInventaireOriginaux(async () => { throw new Error('accès refusé'); })).rejects.toThrow('accès refusé');
    await expect(compterInventaireOriginaux(async () => [], { maxPages: 0 })).rejects.toThrow('invalide');
  });
});
