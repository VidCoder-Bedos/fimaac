/**
 * P114 — Le grand livre a un compte, un compte a une adresse.
 *
 * `LedgerView` ouvrait le grand livre sur `accounts[0]?.code` : le premier compte
 * **du plan**, qui n'a le plus souvent aucun mouvement — l'écran d'arrivée
 * affichait donc « Aucun mouvement », phrase qui ne distingue pas « ce compte est
 * calme » de « vous n'avez rien choisi ». Et le compte vivait dans un `useState` :
 * impossible d'envoyer « le grand livre du 401 » à un collègue, alors que la
 * balance (P113) et les filtres (P104) savent déjà le faire.
 *
 * Trois fonctions pures, pour que ces deux défauts se mesurent sans DOM.
 */

/**
 * Le compte qu'on montre à l'arrivée : le premier compte **mouvementé** (dans
 * l'ordre du plan), sinon le premier du plan, sinon aucun. On n'ouvre pas sur un
 * compte vide quand un compte vivant existe.
 */
export function compteParDefaut(codes: readonly string[], mouvementes: Iterable<string>): string {
  const actifs = new Set(mouvementes);
  const premierActif = codes.find((c) => actifs.has(c));
  return premierActif ?? codes[0] ?? "";
}

/**
 * Pourquoi le grand livre n'affiche aucune ligne — trois cas, trois phrases :
 * rien de choisi (le geste à faire), un compte réellement sans mouvement (le
 * constat, avec le compte nommé), et des lignes (aucune raison).
 */
export function videGrandLivre(
  compte: string,
  lignes: number,
  comptesDisponibles = 0,
): { titre: string; description: string } | null {
  if (lignes > 0) return null;
  const choisi = (compte || "").trim();
  if (!choisi) {
    return {
      titre: "Aucun compte choisi",
      description:
        comptesDisponibles > 0
          ? "Choisissez un compte dans la liste — ou ouvrez directement une adresse comme ?compte=401 — pour voir ses mouvements."
          : "Le plan de comptes de ce dossier est vide : importez ou créez des comptes avant de consulter le grand livre.",
    };
  }
  return {
    titre: `Le compte ${choisi} n'a aucun mouvement`,
    description: "Les écritures validées de l'exercice ne touchent pas ce compte ; les écritures en brouillon ne comptent pas.",
  };
}
