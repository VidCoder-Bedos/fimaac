// ============================================================================
// FIMAAC — L'onglet vit dans l'URL, sans que chaque écran le réécrive (P82)
//
// La P77 a mis l'onglet dans l'URL de deux écrans à onglets groupés. Les huit
// autres écrans à onglets faisaient encore `useState("...")` : ni lien profond,
// ni retour au bon onglet après un rechargement. Recopier la logique huit fois
// aurait produit huit variantes ; ici elle est écrite **une** fois, et les
// écrans ne déclarent plus que la liste des onglets et le défaut.
// ============================================================================

import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ecrireOnglet, lireOnglet } from "./ongletUrl";

/**
 * `[onglet, choisirOnglet]` — l'onglet actif est lu dans `?onglet=` (validé
 * contre `valides`, défaut sinon) et réécrit en `replace` : l'historique du
 * navigateur ne se remplit pas d'un onglet par clic.
 */
export function useOngletUrl(valides: readonly string[], defaut: string): [string, (id: string) => void] {
  const [params, setParams] = useSearchParams();
  const recherche = params.toString();
  const [onglet, setOnglet] = useState(() => lireOnglet(recherche, valides, defaut));
  const choisirOnglet = useCallback(
    (id: string) => {
      setOnglet(id);
      const q = ecrireOnglet(id, valides, defaut, recherche);
      setParams(new URLSearchParams(q.slice(1)), { replace: true });
    },
    [recherche, setParams, valides, defaut],
  );
  return [onglet, choisirOnglet];
}

/**
 * P95 — une **intention** passée par l'URL (`?nouvelle=1`), consommée une fois.
 *
 * La palette doit pouvoir demander un geste à un écran qu'elle n'a pas encore
 * ouvert (« Saisir une écriture » depuis n'importe où). Le geste est décrit par
 * l'URL, l'écran le joue à l'arrivée, puis le paramètre disparaît : recharger la
 * page ne rejoue pas l'action — un formulaire vide ne s'ouvre pas tout seul.
 *
 * Écrit ici, comme `useOngletUrl`, pour qu'aucun écran n'ait à réécrire sa
 * propre lecture de `searchParams` (ni son propre `setParams`).
 */
export function useIntention(nom: string, jouer: () => void, actif = true): void {
  const [params, setParams] = useSearchParams();
  const demade = params.get(nom) === "1";
  useEffect(() => {
    if (!demade) return;
    if (actif) jouer();
    const suite = new URLSearchParams(params);
    suite.delete(nom);
    setParams(suite, { replace: true });
    // `jouer` est volontairement hors dépendances : l'intention ne se rejoue que
    // si le paramètre revient dans l'URL, pas à chaque rendu de l'écran.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demade, nom, actif, params, setParams]);
}
