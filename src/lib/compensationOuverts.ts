/**
 * P133 — Un encours réglé ne vieillit plus.
 *
 * Défaut mesuré : la balance âgée ne regardait qu'un drapeau, `line.letter`.
 * Tant qu'un règlement n'était pas **lettré à la main** contre sa facture, la
 * facture restait ouverte et son montant entier vieillissait — alors que le
 * compte du tiers, lui, était soldé. Un client qui paie comptant apparaissait en
 * « 61-90 j » deux mois plus tard, et le total de la balance âgée ne tombait pas
 * sur le solde réel des comptes 411/401.
 *
 * Règle de ce lot, appliquée aux seules lignes **non lettrées** :
 *
 *   **le règlement le plus ancien éteint la facture la plus ancienne**
 *
 * (compensation FIFO par échéance — à défaut de lettrage explicite, c'est la
 * convention des balances âgées). La facture partiellement réglée reste ouverte
 * **de son reste, à son échéance d'origine** : c'est ce reste, et lui seul, qui
 * vieillit. Un trop-perçu reste ouvert en négatif : c'est une avance, pas un zéro.
 */
interface OuvertCompensable {
  /** Date de la pièce (ISO) — informatif. */
  date: string;
  /** Échéance (ISO) : c'est elle qui ordonne et qui date le vieillissement. */
  due: string;
  /** Montant signé : positif = débit (facture), négatif = crédit (règlement). */
  montant: number;
  /** P134 — ce que le reste doit retrouver à l'écran (n° de pièce, libellé…). */
  ref?: string;
}

const parEcheance = (a: OuvertCompensable, b: OuvertCompensable) =>
  a.due.localeCompare(b.due) || a.date.localeCompare(b.date);

/**
 * Compense les crédits contre les débits, du plus ancien au plus récent, et rend
 * ce qui **reste ouvert** — dans l'ordre des échéances. Ne modifie pas l'entrée.
 */
export function compenserOuverts(ouverts: readonly OuvertCompensable[]): OuvertCompensable[] {
  const debits = ouverts.filter((o) => o.montant > 0).map((o) => ({ ...o })).sort(parEcheance);
  const credits = ouverts.filter((o) => o.montant < 0).map((o) => ({ ...o })).sort(parEcheance);
  const restesCredits: OuvertCompensable[] = [];

  let c = 0;
  for (const debit of debits) {
    while (debit.montant > 0 && c < credits.length) {
      const credit = credits[c];
      const disponible = -credit.montant; // positif
      if (disponible <= 0) { c++; continue; }
      if (disponible >= debit.montant) {
        credit.montant += debit.montant; // le crédit se consomme (devient moins négatif)
        debit.montant = 0;
        if (credit.montant === 0) c++;
      } else {
        debit.montant -= disponible;
        credit.montant = 0;
        c++;
      }
    }
  }
  for (; c < credits.length; c++) if (credits[c].montant !== 0) restesCredits.push(credits[c]);

  const restes = [...debits.filter((d) => d.montant !== 0), ...restesCredits];
  return restes.sort(parEcheance);
}
