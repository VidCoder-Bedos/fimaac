// ============================================================================
// FIMAAC — Les filtres aussi ont une adresse (P103)
//
// Le registre (point 13) laissait écrit : « les sous-vues qui ne sont pas des
// Tabs (filtres) restent hors URL ». C'était le cas du dossier ouvert dans
// l'écran Documents : un `useState` qui ne survit pas au rechargement et qu'on
// ne peut pas envoyer à un collègue.
//
// Ici, deux fonctions pures, dans l'esprit de `ongletUrl.ts` (P77) :
//   · **lire** un dossier depuis la chaîne de recherche, en validant chaque
//     valeur contre ce que l'écran sait afficher (une valeur inconnue est
//     ignorée, jamais une erreur) ;
//   · **écrire** un dossier sans détruire les autres paramètres, et sans écrire
//     le défaut (une URL propre reste propre).
// ============================================================================

/** Les clés d'adresse d'un dossier. */
const CLE_EXERCICE = "exercice";
const CLE_MOIS = "mois";
const CLE_DOSSIER = "dossier";

export interface DossierAdresse {
  exercise?: string;
  month?: number;
  folder?: string;
}

const params = (recherche: string) => new URLSearchParams(recherche.startsWith("?") ? recherche.slice(1) : recherche);

/** Lit un dossier : exercice libre, mois 1-12, dossier parmi ceux de l'écran. */
export function lireDossier(recherche: string, dossiersValides: readonly string[]): DossierAdresse {
  const p = params(recherche);
  const out: DossierAdresse = {};
  const exercice = (p.get(CLE_EXERCICE) || "").trim();
  if (/^\d{4}$/.test(exercice)) out.exercise = exercice;
  const mois = Number.parseInt(p.get(CLE_MOIS) ?? "", 10);
  if (Number.isInteger(mois) && mois >= 1 && mois <= 12) out.month = mois;
  const dossier = (p.get(CLE_DOSSIER) || "").trim();
  if (dossiersValides.includes(dossier)) out.folder = dossier;
  return out;
}

/**
 * Écrit un dossier dans la chaîne de recherche, en conservant les autres
 * paramètres. Les valeurs vides ou invalides sont retirées (pas de
 * `?dossier=` muet) ; rend `""` quand il ne reste rien.
 */
export function ecrireDossier(dossier: DossierAdresse, dossiersValides: readonly string[], recherche = ""): string {
  const p = params(recherche);
  if (dossier.exercise && /^\d{4}$/.test(dossier.exercise)) p.set(CLE_EXERCICE, dossier.exercise);
  else p.delete(CLE_EXERCICE);
  if (dossier.month && Number.isInteger(dossier.month) && dossier.month >= 1 && dossier.month <= 12) p.set(CLE_MOIS, String(dossier.month));
  else p.delete(CLE_MOIS);
  if (dossier.folder && dossiersValides.includes(dossier.folder)) p.set(CLE_DOSSIER, dossier.folder);
  else p.delete(CLE_DOSSIER);
  const texte = p.toString();
  return texte ? `?${texte}` : "";
}

/* ---------------------------------------------------------------------------
 * P104 — un filtre simple (une valeur choisie dans une liste), pour les écrans
 * qui n'ont pas de dossier : statut du journal, catégorie et état d'une
 * obligation. Même contrat que le dossier : valeur validée, défaut non écrit,
 * autres paramètres conservés.
 * ------------------------------------------------------------------------- */

/** Lit un filtre : une valeur hors liste retombe sur le défaut, sans erreur. */
export function lireValeur(recherche: string, cle: string, valides: readonly string[], defaut: string): string {
  const demande = (params(recherche).get(cle) || "").trim();
  return valides.includes(demande) ? demande : defaut;
}

/**
 * Écrit un filtre. Le défaut **retire** le paramètre (une URL propre reste
 * propre) ; les autres paramètres sont conservés ; rend `""` s'il ne reste rien.
 */
export function ecrireValeur(valeur: string, cle: string, valides: readonly string[], defaut: string, recherche = ""): string {
  const p = params(recherche);
  const retenue = valides.includes(valeur) ? valeur : defaut;
  if (retenue === defaut) p.delete(cle);
  else p.set(cle, retenue);
  const texte = p.toString();
  return texte ? `?${texte}` : "";
}

/* ---------------------------------------------------------------------------
 * P141 — une **recherche** (texte libre) a une adresse elle aussi.
 *
 * Un filtre à liste se valide contre ce que l'écran sait afficher ; un texte
 * libre, non — il n'y a rien à valider, seulement des bornes :
 *   · espaces de bord retirés (une recherche d'espaces n'est pas une recherche) ;
 *   · longueur bornée (`TEXTE_MAX`) : une adresse ne porte pas un roman, et un
 *     `?q=` de 5 000 caractères casse les liens qu'on colle dans un courriel ;
 *   · le vide **retire** le paramètre (une URL propre reste propre) ;
 *   · les autres paramètres sont conservés (l'onglet, la classe, le compte).
 * ------------------------------------------------------------------------- */

/** Longueur au-delà de laquelle une recherche n'est plus une adresse. */
export const TEXTE_MAX = 80;

/** Lit un texte libre : espaces de bord retirés, longueur bornée, jamais d'erreur. */
export function lireTexte(recherche: string, cle = "q", max = TEXTE_MAX): string {
  const brut = (params(recherche).get(cle) ?? "").trim();
  return brut.length > max ? brut.slice(0, max).trim() : brut;
}

/**
 * Écrit un texte libre. Le vide retire le paramètre ; les autres paramètres
 * sont conservés ; rend `""` s'il ne reste rien.
 */
export function ecrireTexte(valeur: string, cle = "q", recherche = "", max = TEXTE_MAX): string {
  const p = params(recherche);
  const propre = String(valeur ?? "").trim().slice(0, max).trim();
  if (propre) p.set(cle, propre);
  else p.delete(cle);
  const texte = p.toString();
  return texte ? `?${texte}` : "";
}
