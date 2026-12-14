/** Agrégation en mémoire d'un inventaire privilégié, sans réseau ni suppression.
 * Le fournisseur doit lire les pages dans une même transaction REPEATABLE READ
 * en lecture seule ; ce module ne peut pas vérifier cette garantie.
 */
export const constatsOriginaux = [
  'document_sans_objet', 'document_sans_verification', 'objet_remplace_ou_version_modifiee',
  'taille_storage_indisponible', 'taille_incoherente', 'metadonnees_concordantes',
  'reservation_active', 'reservation_expiree', 'reservation_annulee',
  'reservation_terminee_sans_document', 'objet_sans_reservation',
] as const;
export type ConstatOriginal = typeof constatsOriginaux[number];
type Page = (apres: string, limite: number, signal?: AbortSignal) => Promise<unknown>;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const statutsDoc = new Set<string>(constatsOriginaux.slice(0, 6));
const statutsObjet = new Set<string>(constatsOriginaux.slice(6));

export async function compterInventaireOriginaux(lirePage: Page, options: { signal?: AbortSignal; maxPages?: number } = {}): Promise<{ comptes: Record<ConstatOriginal, number>; total: number }> {
  const maxPages = options.maxPages ?? 10_000;
  if (!Number.isSafeInteger(maxPages) || maxPages < 1 || maxPages > 10_000) throw new Error('Limite de pages invalide.');
  const comptes = Object.fromEntries(constatsOriginaux.map(s => [s, 0])) as Record<ConstatOriginal, number>;
  let apres = '', total = 0;
  for (let page = 0; page < maxPages; page++) {
    if (options.signal?.aborted) throw new Error('Inventaire annulé.');
    const resultat = await lirePage(apres, 100, options.signal);
    if (options.signal?.aborted) throw new Error('Inventaire annulé.');
    if (!Array.isArray(resultat) || resultat.length > 100) throw new Error('Page d’inventaire invalide.');
    for (const entree of resultat) {
      if (!entree || typeof entree !== 'object') throw new Error('Page d’inventaire invalide.');
      const { cursor_key: cle, finding: constat, document_id: doc, object_id: objet } = entree as Record<string, unknown>;
      if (typeof cle !== 'string' || cle <= apres || typeof constat !== 'string' ||
          (doc !== null && (typeof doc !== 'string' || !uuid.test(doc))) ||
          (objet !== null && (typeof objet !== 'string' || !uuid.test(objet)))) throw new Error('Page d’inventaire invalide.');
      if (typeof doc === 'string') {
        if (cle !== `d:${doc}` || !statutsDoc.has(constat) || (constat === 'document_sans_objet' ? objet !== null : objet === null)) throw new Error('Page d’inventaire invalide.');
      } else if (typeof objet !== 'string' || cle !== `o:${objet}` || !statutsObjet.has(constat)) {
        throw new Error('Page d’inventaire invalide.');
      }
      comptes[constat as ConstatOriginal]++; total++; apres = cle;
    }
    if (resultat.length < 100) return { comptes, total };
  }
  // Une page pleine en fin de limite ne prouve pas que l'inventaire est terminé.
  throw new Error('Inventaire incomplet : limite de pages atteinte.');
}
