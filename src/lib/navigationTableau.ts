/**
 * P124 — Un tableau se parcourt au clavier.
 *
 * Le registre le dit depuis la première revue : « navigation par flèches dans les
 * tableaux (seulement la palette ⌘K) ». Les lignes de la balance sont cliquables
 * et ouvrables au double-clic, mais un utilisateur au clavier ne pouvait pas
 * **atteindre** la première : aucune ligne n'était focusable, et une fois
 * focusée, rien ne la déplaçait.
 *
 * Deux règles ici, pures et testables sans DOM :
 *   · **une seule ligne dans l'ordre de tabulation** (la courante) — sinon
 *     soixante tabulations traversent la balance avant d'en sortir ;
 *   · **les flèches déplacent cette ligne** — bornées aux extrémités, jamais
 *     circulaires : un tableau n'est pas un carrousel, et sauter de la dernière
 *     à la première ligne ferait perdre le fil.
 */

/** Les touches qu'un tableau écoute. Le reste appartient au navigateur. */
type ToucheTableau = "ArrowDown" | "ArrowUp" | "Home" | "End";

/**
 * L'index de la ligne qui prend le focus. `-1` signifie « aucune ligne n'a
 * encore le focus » : la première flèche entre dans le tableau par l'extrémité
 * correspondante (bas → première ligne, haut → dernière).
 */
export function prochainIndex(courant: number, touche: ToucheTableau, total: number): number {
  if (total <= 0) return -1;
  if (courant < 0) return touche === "ArrowUp" ? total - 1 : 0;
  switch (touche) {
    case "ArrowDown":
      return Math.min(courant + 1, total - 1);
    case "ArrowUp":
      return Math.max(courant - 1, 0);
    case "Home":
      return 0;
    case "End":
      return total - 1;
  }
}

/** La touche est-elle une touche de parcours ? (le reste repart au navigateur) */
export function estToucheTableau(touche: string): touche is ToucheTableau {
  return touche === "ArrowDown" || touche === "ArrowUp" || touche === "Home" || touche === "End";
}
