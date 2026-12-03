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
import { ecrireDossier, ecrireTexte, ecrireValeur, lireDossier, lireTexte, lireValeur, TEXTE_MAX, type DossierAdresse } from "./filtresUrl";
import { dossierAffiche, ongletAffiche, valeurAffichee } from "./adresseVivante";
import { lienEcran } from "./lienEcran";

/**
 * `[onglet, choisirOnglet]` — l'onglet actif est lu dans `?onglet=` (validé
 * contre `valides`, défaut sinon) et réécrit en `replace` : l'historique du
 * navigateur ne se remplit pas d'un onglet par clic.
 */
export function useOngletUrl(valides: readonly string[], defaut: string): [string, (id: string) => void] {
  const [params, setParams] = useSearchParams();
  const recherche = params.toString();
  const [ongletChoisi, setOnglet] = useState(() => lireOnglet(recherche, valides, defaut));
  // P112 — l'état local n'est qu'une avance au moment du clic : **l'adresse fait
  // foi**. Sans cela, un lien de la palette vers un onglet de l'écran courant
  // (même route, autre recherche) ne changeait rien à l'écran.
  const onglet = ongletAffiche(ongletChoisi, recherche, valides, defaut);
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

/**
 * P103 — le dossier ouvert vit dans l'URL (`?exercice=2026&mois=3&dossier=achat`).
 *
 * Même mécanique que `useOngletUrl`, et au même endroit : un écran ne réécrit
 * pas sa propre lecture de `searchParams` (garde de la P82). Ici l'écriture
 * **pousse** une entrée d'historique — contrairement à l'onglet qui la remplace :
 * ouvrir un dossier est une navigation, et le bouton Retour doit y revenir.
 */
export function useDossierUrl(dossiersValides: readonly string[]): [DossierAdresse, (dossier: DossierAdresse) => void] {
  const [params, setParams] = useSearchParams();
  const recherche = params.toString();
  const [dossierChoisi, setDossierEtat] = useState<DossierAdresse>(() => lireDossier(recherche, dossiersValides));
  // P112 — même règle que l'onglet : ouvrir un dossier par un lien pendant qu'un
  // autre est affiché doit l'ouvrir. L'objet garde son identité quand rien ne
  // change (les `useMemo` des écrans ne se réveillent pas).
  const dossier = dossierAffiche(dossierChoisi, recherche, dossiersValides);
  const choisirDossier = useCallback(
    (nouveau: DossierAdresse) => {
      setDossierEtat(nouveau);
      const q = ecrireDossier(nouveau, dossiersValides, recherche);
      setParams(new URLSearchParams(q.slice(1)));
    },
    [recherche, setParams, dossiersValides],
  );
  return [dossier, choisirDossier];
}

/**
 * P104 — un filtre simple vit dans l'URL (`?statut=draft`, `?etat=en_retard`).
 *
 * Différence assumée avec `useDossierUrl` : un filtre **remplace** l'entrée
 * d'historique (ce n'est pas une navigation, on ne veut pas un Retour par
 * valeur de filtre), tandis qu'ouvrir un dossier en **pousse** une.
 */
export function useFiltreUrl(cle: string, valides: readonly string[], defaut: string): [string, (valeur: string) => void] {
  const [params, setParams] = useSearchParams();
  const recherche = params.toString();
  // La liste des valeurs valides vient souvent des données : sa stabilité se
  // mesure sur son contenu, pas sur son identité.
  const signature = valides.join("\u0000");
  const [valeurChoisie, setValeur] = useState(() => lireValeur(recherche, cle, valides, defaut));
  // P112 — un lien `?statut=draft` ouvert depuis l'écran déjà affiché change le
  // filtre : c'est l'adresse qui décide, pas l'état local.
  const valeur = valeurAffichee(valeurChoisie, recherche, cle, valides, defaut);
  const choisir = useCallback(
    (nouvelle: string) => {
      setValeur(nouvelle);
      const q = ecrireValeur(nouvelle, cle, valides, defaut, recherche);
      setParams(new URLSearchParams(q.slice(1)), { replace: true });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [recherche, setParams, cle, signature, defaut],
  );
  return [valeur, choisir];
}

/**
 * P141 — une recherche a une adresse (`?q=ciment`) : elle survit au rechargement,
 * se colle dans un courriel, et le Retour ne se remplit pas d'une lettre par
 * frappe (écriture en `replace`).
 *
 * L'adresse fait foi (règle P112) : un lien `?q=` ouvert pendant que l'écran
 * affiche une autre recherche **remplace** la valeur du champ. C'est l'effet qui
 * la synchronise — le champ reste éditable, donc il garde un état local.
 */
export function useRechercheUrl(cle = "q", max = TEXTE_MAX): [string, (valeur: string) => void] {
  const [params, setParams] = useSearchParams();
  const recherche = params.toString();
  const dansLAdresse = lireTexte(recherche, cle, max);
  const [valeur, setValeur] = useState(dansLAdresse);
  useEffect(() => {
    setValeur(lireTexte(recherche, cle, max));
  }, [recherche, cle, max]);
  const ecrire = useCallback(
    (nouvelle: string) => {
      setValeur(nouvelle);
      const q = ecrireTexte(nouvelle, cle, recherche, max);
      setParams(new URLSearchParams(q.slice(1)), { replace: true });
    },
    [recherche, setParams, cle, max],
  );
  return [valeur, ecrire];
}

/**
 * P115 — un geste qui change d'onglet **et** pose un filtre, en **une** écriture.
 *
 * Deux `setParams` successifs partent de la même chaîne : le second écrase le
 * premier, et l'on arrive sur l'onglet sans son filtre. Ce hook compose l'URL
 * avec `lienEcran` (pure) et **pousse** une entrée d'historique — c'est une
 * navigation, le Retour doit revenir à l'écran de départ.
 */
export function useLienEcran(
  ongletValides: readonly string[],
  ongletDefaut: string,
  cle: string,
  valeursValides: readonly string[],
  valeurDefaut: string,
): (onglet: string, valeur: string) => void {
  const [params, setParams] = useSearchParams();
  const recherche = params.toString();
  const signature = valeursValides.join("\u0000");
  return useCallback(
    (onglet: string, valeur: string) => {
      const q = lienEcran(onglet, ongletValides, ongletDefaut, cle, valeur, valeursValides, valeurDefaut, recherche);
      setParams(new URLSearchParams(q.slice(1)));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [recherche, setParams, ongletValides, ongletDefaut, cle, signature, valeurDefaut],
  );
}
