// ============================================================================
// FIMAAC — P191 : un code partiel dit ce qui reste ouvert
//
// La P150 a appris à lettrer un montant, la P186 à en retirer un. L'écran de
// lettrage affichait, pour un code partiel, un badge « partiel 40 000 » : le
// montant **lettré**, sans dire sur combien ni ce qui restait ouvert. Deux
// lectures possibles pour un même badge (« il reste 40 000 à lettrer » ou « 40 000
// sont lettrés »), et aucune ne disait le reste.
//
// Ici : un code partiel nomme ses trois nombres — lettré, total, reste — et une
// phrase le dit à l'endroit où on le délettre. Aucune fonction de ce module
// n'écrit en base.
// ============================================================================
import { montantLettre } from "./lettragePartiel";

interface LigneLettree {
  debit?: number;
  credit?: number;
  letter?: string | null;
  letteredAmount?: number | null;
}

interface ResteDuCode {
  /** Ce que le code porte réellement, ligne à ligne (valeur absolue). */
  lettre: number;
  /** Le total des lignes du code, lettrées ou non. */
  total: number;
  /** Ce qui reste ouvert sur ces lignes. */
  reste: number;
  /** Vrai dès qu'une ligne du code n'est pas lettrée en entier. */
  partiel: boolean;
  /** Nombre de lignes lues (le code peut être repris ligne à ligne). */
  lignes: number;
}

const abs = (n: number) => Math.abs(n);

/**
 * Les trois nombres d'un code de lettrage, lus sur ses lignes.
 *
 * `partiel` n'est vrai que si le code **porte** quelque chose et qu'il reste
 * quelque chose d'ouvert : un code qui ne lettre rien n'est pas « partiel », et
 * un code entièrement lettré ne l'est pas non plus.
 */
export function resteDuCode(lignes: readonly LigneLettree[]): ResteDuCode {
  let lettre = 0;
  let total = 0;
  for (const l of lignes) {
    const montant = Math.round(abs((l.debit || 0) - (l.credit || 0)));
    total += montant;
    lettre += Math.round(Math.min(montantLettre(l), montant));
  }
  const reste = Math.max(0, total - lettre);
  return { lettre, total, reste, partiel: lettre > 0 && reste > 0, lignes: lignes.length };
}

/**
 * « partiel : 40000 FCFA lettrés sur 100000 · 60000 encore ouverts »
 *
 * Ou `null` : un code entièrement lettré n'a rien à dire de plus que son badge.
 * Les nombres sont bruts (pas de mise en forme) : l'écran les formate, le module
 * dit la phrase.
 */
export function phraseResteDuCode(r: ResteDuCode): string | null {
  if (!r.partiel) return null;
  return `partiel : ${r.lettre} FCFA lettrés sur ${r.total} · ${r.reste} encore ouverts`;
}
