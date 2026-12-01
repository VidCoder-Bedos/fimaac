/**
 * P112 — Ce qui est affiché suit l'adresse, même quand elle change sous nos pieds.
 *
 * Les hooks d'URL (P77, P103, P104) lisaient la chaîne de recherche **une fois**,
 * au montage, et gardaient ensuite leur propre état. Tant qu'on ne cliquait que
 * dans l'écran, les deux restaient d'accord. Mais une adresse peut changer
 * autrement :
 *
 *   · la palette ⌘K écrit `?onglet=balance` **depuis l'écran où l'on est déjà**
 *     (même route) : le composant n'est pas remonté, l'état local restait sur
 *     l'onglet précédent, et le lien profond ne faisait rien ;
 *   · le bouton Retour du navigateur ramène une adresse antérieure ;
 *   · un lien collé dans la barre change la recherche sans changer la route.
 *
 * Règle unique, écrite une fois et réutilisée par les trois hooks : **l'état
 * local n'est qu'une avance immédiate ; ce qui est affiché est toujours relu
 * dans l'adresse**. Quand les deux concordent, l'objet rendu garde son identité
 * (les `useMemo` des écrans ne se réveillent pas pour rien).
 */
import { lireOnglet } from "./ongletUrl";
import { lireDossier, lireValeur, type DossierAdresse } from "./filtresUrl";

/** L'onglet affiché : l'adresse fait foi, l'état local ne sert qu'à l'instant du clic. */
export function ongletAffiche(actuel: string, recherche: string, valides: readonly string[], defaut: string): string {
  const lu = lireOnglet(recherche, valides, defaut);
  return lu === actuel ? actuel : lu;
}

/** Le filtre affiché (`?statut=`, `?categorie=`), même règle. */
export function valeurAffichee(actuelle: string, recherche: string, cle: string, valides: readonly string[], defaut: string): string {
  const lu = lireValeur(recherche, cle, valides, defaut);
  return lu === actuelle ? actuelle : lu;
}

/**
 * Le dossier affiché (`?exercice=&mois=&dossier=`). Ici la valeur est un objet :
 * quand l'adresse dit la même chose, on rend **l'objet courant** pour que les
 * dépendances de `useMemo` ne changent pas à chaque rendu.
 */
export function dossierAffiche(actuel: DossierAdresse, recherche: string, dossiersValides: readonly string[]): DossierAdresse {
  const lu = lireDossier(recherche, dossiersValides);
  const meme =
    (actuel.exercise ?? null) === (lu.exercise ?? null) &&
    (actuel.month ?? null) === (lu.month ?? null) &&
    (actuel.folder ?? null) === (lu.folder ?? null);
  return meme ? actuel : lu;
}
