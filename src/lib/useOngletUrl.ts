// ============================================================================
// FIMAAC — L'onglet vit dans l'URL, sans que chaque écran le réécrive (P82)
//
// La P77 a mis l'onglet dans l'URL de deux écrans à onglets groupés. Les huit
// autres écrans à onglets faisaient encore `useState("...")` : ni lien profond,
// ni retour au bon onglet après un rechargement. Recopier la logique huit fois
// aurait produit huit variantes ; ici elle est écrite **une** fois, et les
// écrans ne déclarent plus que la liste des onglets et le défaut.
// ============================================================================

import { useCallback, useState } from "react";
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
