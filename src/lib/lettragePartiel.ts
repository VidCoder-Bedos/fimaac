/**
 * P150 — Le lettrage partiel se déclare, il ne se devine pas.
 *
 * Reste de la promesse 17. Jusqu'ici, une ligne était lettrée **en entier** : le
 * bouton exigeait un écart nul, et une facture de 100 000 réglée par 60 000 ne
 * pouvait donc pas être lettrée du tout. L'écran répondait « écart : 40 000 » et
 * laissait faire la compensation FIFO de la P133 — c'est-à-dire un règlement
 * **implicite**, que personne ne relisait.
 *
 * Règle de ce lot :
 *
 *   **on ne lettre à moitié que si on le dit, et le reste s'attribue dans
 *   l'ordre des dates.**
 *
 * Trois choses en découlent, et elles sont toutes pures ici :
 *
 *   1. un lettrage partiel **nomme son montant** (`letteredAmount`) : la ligne
 *      garde son code, mais seule la partie lettrée sort de l'encours ;
 *   2. le côté le plus petit est lettré **en entier**, le plus grand est lettré
 *      **du plus ancien au plus récent** (même convention que la P133) ;
 *   3. ce qui n'a pas pu être lettré est un **reste**, affiché — pas un silence.
 */

/** Une ligne soumise au lettrage, telle que l'écran la connaît. */
interface LigneAuLettrage {
  /** Identité à l'écran (`entryId|lineId`, ou `lineId` seul). */
  ref: string;
  /** Date de la pièce (ISO) : c'est elle qui ordonne le côté qui déborde. */
  date: string;
  /** Montant signé : positif = débit, négatif = crédit. */
  montant: number;
}

interface RepartitionLettrage {
  /** Ce que chaque ligne reçoit réellement, en valeur absolue, dans l'ordre d'entrée. */
  allocations: { ref: string; lettre: number }[];
  /** Ce qui reste ouvert après le lettrage (valeur absolue). */
  reste: number;
  /** Vrai dès qu'une ligne n'est pas lettrée en entier. */
  partiel: boolean;
}

const abs = (n: number) => Math.abs(n);

/**
 * Répartit un lettrage sur des lignes sélectionnées : le côté le plus petit part
 * en entier, le plus grand du plus ancien au plus récent. Rend aussi le reste.
 *
 * Une sélection qui n'a que des débits (ou que des crédits) ne se lettre pas :
 * `allocations` est vide et `partiel` est faux — ce n'est pas un lettrage
 * partiel, c'est pas de lettrage du tout.
 */
export function repartirLettrage(lignes: readonly LigneAuLettrage[]): RepartitionLettrage {
  const debits = lignes.filter((l) => l.montant > 0);
  const credits = lignes.filter((l) => l.montant < 0);
  const totalDebit = debits.reduce((s, l) => s + l.montant, 0);
  const totalCredit = credits.reduce((s, l) => s + abs(l.montant), 0);
  const cible = Math.min(totalDebit, totalCredit);
  const reste = abs(totalDebit - totalCredit);
  if (cible === 0) {
    return { allocations: [], reste: totalDebit + totalCredit, partiel: false };
  }

  const allocations = new Map<string, number>();
  for (const l of lignes) allocations.set(l.ref, 0);

  /** Le côté qui ne déborde pas : tout est lettré. */
  const fixe = totalDebit <= totalCredit ? debits : credits;
  for (const l of fixe) allocations.set(l.ref, abs(l.montant));

  /**
   * Le côté qui déborde : du plus ancien au plus récent, jusqu'à la cible.
   * À montants égaux, l'ordre d'entrée tranche (tri stable).
   */
  const deborde = totalDebit > totalCredit ? [...debits] : [...credits];
  let resteAConsommer = cible;
  for (const l of deborde) {
    if (resteAConsommer <= 0) break;
    const part = Math.min(abs(l.montant), resteAConsommer);
    allocations.set(l.ref, part);
    resteAConsommer -= part;
  }

  const resultat = lignes
    .map((l) => ({ ref: l.ref, lettre: allocations.get(l.ref) ?? 0, montant: abs(l.montant) }))
    .filter((a) => a.lettre > 0)
    .map(({ ref, lettre }) => ({ ref, lettre }));

  const partiel = lignes.some((l) => (allocations.get(l.ref) ?? 0) < abs(l.montant) && (allocations.get(l.ref) ?? 0) > 0);
  return { allocations: resultat, reste, partiel };
}

/**
 * Le montant réellement lettré d'une ligne (valeur absolue) : le montant déclaré
 * s'il existe et qu'il est plus petit que la ligne, sinon la ligne entière.
 */
export function montantLettre(ligne: { debit?: number; credit?: number; letter?: string | null; letteredAmount?: number | null }): number {
  if (!ligne.letter) return 0;
  const total = abs((ligne.debit || 0) - (ligne.credit || 0));
  const declare = abs(ligne.letteredAmount ?? 0);
  return declare > 0 && declare < total ? declare : total;
}

/**
 * Le montant encore **ouvert** d'une ligne, signé (même convention que les
 * encours : positif = débit). Une ligne non lettrée est ouverte en entier ; une
 * ligne partiellement lettrée garde son reste ; une ligne lettrée en entier ne
 * pèse plus rien.
 */
export function montantOuvert(ligne: { debit?: number; credit?: number; letter?: string | null; letteredAmount?: number | null }): number {
  const total = (ligne.debit || 0) - (ligne.credit || 0);
  if (!total) return 0;
  const lettre = montantLettre(ligne);
  if (lettre === 0) return total;
  const signe = total > 0 ? 1 : -1;
  return signe * Math.max(0, abs(total) - lettre);
}
