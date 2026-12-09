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

/**
 * P143 — les tranches se règlent : trois **bornes** suffisent à décrire la
 * grille (non échu, borne 1, borne 2, borne 3, au-delà). Aucun écran ne fige
 * plus une liste de libellés : `libellesTranches()` les rend pour la grille
 * demandée, et `SEUILS_AGE` est la grille par défaut de toutes les fonctions.
 */
export type SeuilsAge = readonly [number, number, number];

/** Grille par défaut : 30 / 60 / 90 jours de retard. */
export const SEUILS_AGE: SeuilsAge = [30, 60, 90];

/** Les grilles proposées à l'écran — trois usages réels, pas un champ libre. */
export const TRANCHES_AGE = [
  { id: "30-60-90", seuils: [30, 60, 90] as SeuilsAge, label: "30 / 60 / 90 j" },
  { id: "15-30-45", seuils: [15, 30, 45] as SeuilsAge, label: "15 / 30 / 45 j (relances rapprochées)" },
  { id: "45-90-180", seuils: [45, 90, 180] as SeuilsAge, label: "45 / 90 / 180 j (long terme)" },
] as const;

/** Les bornes d'une grille, d'après son identifiant ; inconnu = défaut. */
export function seuilsTranches(id: string): SeuilsAge {
  return TRANCHES_AGE.find((t) => t.id === id)?.seuils ?? SEUILS_AGE;
}

/**
 * Les libellés d'une grille. Les bornes sont **incluses en haut** de tranche :
 * avec 30/60/90, un retard de 30 jours est en « 0-30 j », 31 en « 31-60 j ».
 */
export function libellesTranches(seuils: SeuilsAge = SEUILS_AGE, langue: "fr" | "en" = "fr"): string[] {
  const [a, b, c] = seuils;
  if (langue === "en") return ["Not yet due", `0-${a} days`, `${a + 1}-${b} days`, `${b + 1}-${c} days`, `+${c} days`];
  return ["Non échu", `0-${a} j`, `${a + 1}-${b} j`, `${b + 1}-${c} j`, `+${c} j`];
}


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
export function trancheAge(retard: number, seuils: SeuilsAge = SEUILS_AGE): number {
  if (retard < 0) return 0;
  if (retard <= seuils[0]) return 1;
  if (retard <= seuils[1]) return 2;
  if (retard <= seuils[2]) return 3;
  return 4;
}

/** L'échéance d'un mouvement d'un tiers, sans avoir à recopier la règle. */
export function echeanceDuTiers(iso: string, conditions?: string): string {
  return echeanceDe(iso, joursEcheance(conditions));
}
