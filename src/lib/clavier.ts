// ============================================================================
// FIMAAC — Ce qui se clique à la souris se clique au clavier (P94)
//
// Le registre promettait une « navigation clavier des tableaux » : le tri a été
// livré (PR #45), l'activation non. Mesure faite sur l'arbre syntaxique : une
// carte de dossier, une formalité du portail, un détail d'écriture — les trois
// gestes les plus courants du produit — n'existaient qu'en `onClick`. Un
// utilisateur au clavier ne pouvait ouvrir **aucun** dossier.
//
// Ici, une seule règle : `touchesClavier(action)` rend les propriétés qui
// rendent un élément activable. Les écrans l'étalent au lieu de recopier trois
// attributs, et l'audit (`scripts/audit-aria.mjs`) reconnaît cet étalement —
// c'est ce qui empêche la règle de redevenir un vœu.
// ============================================================================

import type { KeyboardEvent } from "react";

/** Les touches qui activent un contrôle : Entrée, et l'espace (deux orthographes). */
const TOUCHES_ACTIVATION = new Set(["Enter", " ", "Spacebar"]);

/**
 * Vrai si la touche active un contrôle (Entrée ou Espace).
 *
 * Volontairement **interne** : la garde de la P91 interdit d'ajouter un export
 * que seul un test lirait. Ce qui est public, c'est la règle complète
 * (`touchesClavier`), et elle s'éprouve par son comportement.
 */
function estToucheDActivation(key: string): boolean {
  return TOUCHES_ACTIVATION.has(key);
}

/**
 * Propriétés à étaler sur un élément rendu en DOM pour qu'il s'active au
 * clavier : `{...touchesClavier(() => ouvrir(id))}`.
 *
 * `role="button"` annonce ce que l'élément fait, `tabIndex={0}` le place dans
 * l'ordre de tabulation, et le `preventDefault` empêche la page de défiler
 * quand on appuie sur Espace.
 */
export function touchesClavier(action: () => void) {
  return {
    role: "button" as const,
    tabIndex: 0,
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      if (!estToucheDActivation(e.key)) return;
      e.preventDefault();
      action();
    },
  };
}
