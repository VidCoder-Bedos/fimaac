/**
 * P105 — Le catalogue des modèles d'écriture, filtrable pour de vrai.
 *
 * L'onglet « Bibliothèque » de l'écran Demandes affichait un `<Select>` de
 * catégorie dont la valeur n'était jamais lue : la liste des 49 modèles ne
 * bougeait pas, et l'écran vide annonçait « Tous les modèles sont activés »
 * même quand la cause était le filtre. La catégorie n'est pas stockée dans
 * `EntryTemplate` — mais l'identifiant de la ligne **est** celui du catalogue
 * (seed l. 825), donc elle est retrouvable par `TEMPLATE_BY_ID`, sans
 * migration ni nouvelle colonne.
 */
import { TEMPLATE_BY_ID, TEMPLATE_CATEGORIES } from "./entryTemplates";
import type { EntryTemplate } from "./types";

/** Le vocabulaire du filtre : une valeur hors de ces dix catégories ne filtre pas. */
const CATEGORIES_CONNUES = new Set(TEMPLATE_CATEGORIES.map((c) => c.id));

/** Catégorie d'un modèle : celle du catalogue, sinon `null` (modèle maison). */
function categorieDe(id: string): string | null {
  return TEMPLATE_BY_ID.get(id)?.category ?? null;
}

interface FiltreBibliotheque {
  /** `all` ou l'identifiant d'une catégorie du catalogue. */
  categorie: string;
  /** Recherche libre sur le nom. */
  recherche: string;
}

/**
 * Filtre les modèles disponibles. Une catégorie inconnue ne filtre pas (règle
 * de la P104 : une valeur hors liste retombe sur le défaut, jamais sur une
 * liste vide muette) ; un modèle maison sans entrée de catalogue n'apparaît
 * que sous « Toutes catégories ».
 */
export function filtrerCatalogue(modeles: readonly EntryTemplate[], filtre: FiltreBibliotheque): EntryTemplate[] {
  const q = filtre.recherche.trim().toLowerCase();
  const categorie = CATEGORIES_CONNUES.has(filtre.categorie) ? filtre.categorie : "all";
  return modeles.filter((m) => {
    if (categorie !== "all" && categorieDe(m.id) !== categorie) return false;
    if (q && !m.name.toLowerCase().includes(q)) return false;
    return true;
  });
}

interface RaisonVide {
  titre: string;
  description?: string;
  /** Vrai si retirer le filtre ferait réapparaître des modèles. */
  reinitialiser: boolean;
}

/**
 * Pourquoi la liste est vide — et le dire juste. « Tous les modèles sont
 * activés » n'est vrai que si le catalogue est épuisé ; quand c'est le filtre
 * qui cache les modèles, on le nomme et on propose de le retirer.
 */
export function raisonListeVide(
  catalogue: readonly EntryTemplate[],
  filtre: FiltreBibliotheque,
): RaisonVide | null {
  if (catalogue.length === 0) {
    return {
      titre: "Tous les modèles sont activés",
      description: "Retrouvez-les dans l'onglet « Mes modèles ».",
      reinitialiser: false,
    };
  }
  // Il reste des modèles disponibles, mais aucun ne passe le filtre : c'est le
  // filtre qu'il faut nommer, pas le catalogue.
  const categorie = filtre.categorie !== "all";
  const recherche = filtre.recherche.trim().length > 0;
  if (!categorie && !recherche) return null;
  const total = catalogue.length;
  const reste = `${total} modèle(s) restent disponibles dans les autres catégories.`;
  if (categorie && recherche) {
    return {
      titre: "Aucun modèle ne correspond à ces deux filtres",
      description: `La recherche « ${filtre.recherche.trim()} » ne donne rien dans cette catégorie. ${reste}`,
      reinitialiser: true,
    };
  }
  if (categorie) {
    return {
      titre: "Aucun modèle disponible dans cette catégorie",
      description: `Tous les modèles de cette catégorie sont déjà activés. ${reste}`,
      reinitialiser: true,
    };
  }
  return {
    titre: `Aucun modèle ne contient « ${filtre.recherche.trim()} »`,
    description: reste,
    reinitialiser: true,
  };
}
