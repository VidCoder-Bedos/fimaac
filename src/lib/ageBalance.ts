/**
 * P132 — La balance âgée vieillit par échéance, pas par date de pièce.
 *
 * Défaut mesuré : `agedBalance` calculait l'âge d'un encours avec la **date de
 * l'écriture**. Une facture du 1er mars à 45 jours de conditions, consultée le
 * 20 avril, tombait donc dans « 31-60 j » alors qu'elle n'était **pas encore
 * échue** — et une facture de 25 jours à 30 jours d'échéance était déjà en
 * retard sans que la balance âgée le montre. Le retard n'était pas mesuré, la
 * date de la pièce l'était.
 *
 * Règle de ce lot : l'âge se compte **à partir de l'échéance**
 * (date de pièce + conditions de règlement du tiers), et une tranche « non échu »
 * existe — sans elle, tout encours récent paraît en retard de zéro jour.
 */
import { joursEcheance } from "./conditionsPaiement";

/** Les tranches, dans l'ordre d'affichage. L'index 0 est le **non échu**. */
export const LIBELLES_TRANCHES = ["Non échu", "0-30 j", "31-60 j", "61-90 j", "+90 j"] as const;

/** Date d'échéance d'une pièce : date ISO + nombre de jours de conditions (interne). */
function echeanceDe(iso: string, jours: number): string {
  const d = new Date(iso);
  d.setDate(d.getDate() + jours);
  return d.toISOString().slice(0, 10);
}

/** Jours de retard au sens comptable : négatif = pas encore échu. */
export function joursDeRetard(echeance: string, now: Date = new Date()): number {
  return Math.floor((now.getTime() - new Date(echeance).getTime()) / 86400000);
}

/**
 * L'index de la tranche d'un retard : `-1` (pas échu) → 0, puis 0-30 → 1,
 * 31-60 → 2, 61-90 → 3, au-delà → 4. Bornes incluses en haut de tranche.
 */
export function trancheAge(retard: number): number {
  if (retard < 0) return 0;
  if (retard <= 30) return 1;
  if (retard <= 60) return 2;
  if (retard <= 90) return 3;
  return 4;
}

/** L'échéance d'un mouvement d'un tiers, sans avoir à recopier la règle. */
export function echeanceDuTiers(iso: string, conditions?: string): string {
  return echeanceDe(iso, joursEcheance(conditions));
}
