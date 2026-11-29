// ============================================================================
// FIMAAC — L'onglet se met dans l'URL (P77)
//
// La P68 a fait passer la Liasse de dix onglets à trois groupes, et a laissé sa
// limite écrite : « l'onglet actif n'est pas dans l'URL — un rechargement revient
// au premier onglet, et le lien profond vers "Contrôles de base" est
// impossible ». C'est plus gênant depuis qu'un groupe entier dépend de cet état :
// on ne peut pas envoyer à un collègue « la balance de ce dossier ».
//
// Ici : deux fonctions pures. Lire l'onglet demandé (en le **validant** contre
// la liste des onglets réels) et écrire l'onglet courant sans détruire les
// autres paramètres de l'URL. L'onglet par défaut n'est pas écrit : une URL
// propre reste propre.
// ============================================================================

export const CLE_ONGLET = "onglet";

/** Lit l'onglet demandé ; un onglet inconnu retombe sur le défaut, sans erreur. */
export function lireOnglet(recherche: string, valides: readonly string[], defaut: string): string {
  const params = new URLSearchParams(recherche.startsWith("?") ? recherche.slice(1) : recherche);
  const demande = (params.get(CLE_ONGLET) || "").trim();
  return valides.includes(demande) ? demande : defaut;
}

/**
 * Écrit l'onglet courant dans la chaîne de recherche, en conservant les autres
 * paramètres. L'onglet par défaut est retiré (pas de `?onglet=chart` inutile).
 * Rend `""` (et non `"?"`) quand il ne reste rien.
 */
export function ecrireOnglet(onglet: string, valides: readonly string[], defaut: string, recherche = ""): string {
  const params = new URLSearchParams(recherche.startsWith("?") ? recherche.slice(1) : recherche);
  const retenu = valides.includes(onglet) ? onglet : defaut;
  if (retenu === defaut) params.delete(CLE_ONGLET);
  else params.set(CLE_ONGLET, retenu);
  const texte = params.toString();
  return texte ? `?${texte}` : "";
}

/** L'URL complète à réécrire (chemin + recherche + ancre), sans rechargement. */
export function urlAvecOnglet(chemin: string, recherche: string, hash: string, onglet: string, valides: readonly string[], defaut: string): string {
  return `${chemin}${ecrireOnglet(onglet, valides, defaut, recherche)}${hash}`;
}
