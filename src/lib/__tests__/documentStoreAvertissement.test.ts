import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });
describe('Protection des originaux de session', () => {
  it('avertit à la sortie après un original, sans accumuler les écouteurs', async () => {
    const fenetre = new EventTarget();
    const ajouter = vi.spyOn(fenetre, 'addEventListener');
    vi.stubGlobal('window', fenetre);
    const {putDocumentFile, getDocumentFile} = await import('../documentStore');
    expect(fenetre.dispatchEvent(new Event('beforeunload', {cancelable:true}))).toBe(true);
    const fichier = {} as File;
    putDocumentFile('premier', fichier); putDocumentFile('second', fichier);
    expect(getDocumentFile('premier')).toBe(fichier);
    expect(ajouter).toHaveBeenCalledTimes(1);
    expect(fenetre.dispatchEvent(new Event('beforeunload', {cancelable:true}))).toBe(false);
  });
  it('fonctionne aussi sans objet window', async () => {
    vi.stubGlobal('window', undefined);
    const {putDocumentFile, getDocumentFile} = await import('../documentStore');
    const fichier={} as File; putDocumentFile('test', fichier);
    expect(getDocumentFile('test')).toBe(fichier);
  });
});
