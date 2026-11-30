// ============================================================================
// FIMAAC — La sélection partagée entre un écran et la palette (P97)
//
// La P96 a donné au journal une sélection ; la P95 a donné à la palette des
// commandes d'écran. Elles ne se parlaient pas : la palette ne savait pas
// qu'une sélection existait, donc ne pouvait pas « valider l'écriture
// sélectionnée » — l'exemple même du registre (point 15).
//
// Ici : un état minuscule, un seul mécanisme de notification (celui de la base
// locale, `useSyncExternalStore`), et une règle qui compte : **la sélection
// appartient à un écran**. La palette ne propose d'agir sur elle que là où elle
// a été publiée ; ailleurs, elle n'en sait rien.
// ============================================================================

import { useSyncExternalStore } from "react";

interface SelectionPartagee {
  /** Écran qui a publié la sélection (chemin de route), ou `null`. */
  ecran: string | null;
  /** Identifiants publiés par l'écran — ceux qu'il **affiche**. */
  ids: string[];
}

const VIDE: SelectionPartagee = { ecran: null, ids: [] };

let etat: SelectionPartagee = VIDE;
const abonnes = new Set<() => void>();

function notifier(): void {
  for (const a of abonnes) a();
}

/** Publie la sélection d'un écran (liste vide = plus rien de sélectionné). */
export function publierSelection(ecran: string, ids: readonly string[]): void {
  const suite = [...ids];
  // Pas de notification inutile : la palette ne se redessine pas pour rien.
  if (etat.ecran === ecran && etat.ids.length === suite.length && etat.ids.every((id, i) => id === suite[i])) return;
  etat = suite.length === 0 ? { ecran: null, ids: [] } : { ecran, ids: suite };
  notifier();
}

/**
 * Efface la sélection, éventuellement seulement si elle appartient à `ecran` :
 * un écran qui se démonte n'a pas à effacer la sélection d'un autre.
 */
export function effacerSelection(ecran?: string): void {
  if (etat.ecran === null) return;
  if (ecran !== undefined && etat.ecran !== ecran) return;
  etat = VIDE;
  notifier();
}

/** Ce que la palette a le droit de savoir : l'écran et ses identifiants. */
function lireSelection(): SelectionPartagee {
  return etat;
}

/** Les identifiants à traiter, seulement si l'écran demandeur est celui qui les a publiés. */
export function selectionDeLEcran(ecran: string): string[] {
  return etat.ecran === ecran ? [...etat.ids] : [];
}

function sAbonnerSelection(abonne: () => void): () => void {
  abonnes.add(abonne);
  return () => { abonnes.delete(abonne); };
}

/** Version React : les composants se redessinent sur changement de sélection. */
export function useSelectionPartagee(): SelectionPartagee {
  return useSyncExternalStore(sAbonnerSelection, lireSelection, lireSelection);
}

