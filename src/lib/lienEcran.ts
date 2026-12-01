/**
 * P115 — Un lien d'écran s'écrit **une fois**, et se relit.
 *
 * La P113 a donné une adresse à la balance (`?classe=`), la P114 au grand livre
 * (`?compte=`). Il manquait le geste qui va de l'une à l'autre : « voir le grand
 * livre de ce compte ». Naïvement, ce geste s'écrit en deux temps — changer
 * l'onglet, puis poser le compte — et chaque écriture recalcule l'URL depuis la
 * même chaîne périmée : la seconde écrase la première, et l'on arrive sur le
 * grand livre sans compte (ou l'inverse).
 *
 * Ici, une seule fonction pure compose les deux paramètres dans **une** chaîne,
 * et les lecteurs de P77/P104 la relisent comme n'importe quelle adresse. C'est
 * le va-et-vient qui est testé : ce qui s'écrit doit se relire identique.
 */
import { ecrireOnglet } from "./ongletUrl";
import { ecrireValeur } from "./filtresUrl";

/** Compose `?onglet=…&<cle>=…` en une écriture, sans perdre les autres paramètres. */
export function lienEcran(
  onglet: string,
  ongletValides: readonly string[],
  ongletDefaut: string,
  cle: string,
  valeur: string,
  valeursValides: readonly string[],
  valeurDefaut: string,
  recherche = "",
): string {
  const avecOnglet = ecrireOnglet(onglet, ongletValides, ongletDefaut, recherche);
  return ecrireValeur(valeur, cle, valeursValides, valeurDefaut, avecOnglet);
}
