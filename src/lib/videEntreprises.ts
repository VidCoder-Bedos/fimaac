/**
 * P118 — Trois vides de l'écran Entreprises qui ne disent pas la même chose.
 *
 * L'écran Entreprises n'avait qu'une phrase pour trois situations, et la
 * première est le défaut corrigé en P105 puis en P111, resté ici :
 *
 *   · une **recherche** qui ne trouve rien affichait « Aucune entreprise —
 *     Ajoutez votre première entreprise cliente. » : faux deux fois (il y a des
 *     entreprises, et le geste proposé n'est pas celui qui manque). Le compteur
 *     du titre disait d'ailleurs « 0 client(s) du portefeuille » ;
 *   · un identifiant d'URL inconnu affichait « Entreprise introuvable » sans
 *     dire s'il s'agit d'un dossier supprimé ou d'une adresse mal copiée ;
 *   · un dossier existant mais hors du périmètre du cabinet affichait « Accès non
 *     autorisé », sans geste de retour.
 *
 * Trois fonctions pour trois vides, dont deux qui refusent de proposer un geste
 * qui ne réparerait rien.
 */

interface RaisonFiche {
  titre: string;
  description: string;
  /** `true` quand un geste de retour au portefeuille a un sens. */
  retour: boolean;
}

/**
 * Pourquoi la liste est vide : aucune entreprise du tout (le geste est la
 * création), ou une recherche qui ne trouve rien (le geste est de l'effacer).
 * Le libellé de la recherche est cité tel quel — c'est ce que l'utilisateur a
 * tapé, pas une catégorie abstraite.
 */
export function raisonListeEntreprises(
  total: number,
  filtrees: number,
  recherche: string,
): { titre: string; description: string; reinitialiser: boolean } | null {
  if (filtrees > 0) return null;
  const q = (recherche || "").trim();
  if (total === 0) {
    return {
      titre: "Aucune entreprise",
      description:
        "Ajoutez votre première entreprise cliente : son nom, son NIF et son régime suffisent pour ouvrir un dossier — les identifiants du portail sont générés à la création.",
      reinitialiser: false,
    };
  }
  return {
    titre: q ? `Aucune entreprise ne correspond à « ${q} »` : "Aucune entreprise affichée",
    description: `${total} entreprise(s) existent dans le portefeuille — la recherche porte sur le nom et le NIF.`,
    reinitialiser: true,
  };
}

/**
 * Pourquoi la fiche ne s'affiche pas. `introuvable` : l'identifiant de l'adresse
 * ne correspond à aucun dossier (supprimé, ou lien mal copié). `hors_peau` :
 * le dossier existe mais n'est pas rattaché à l'utilisateur. Les deux proposent
 * un retour au portefeuille ; aucun ne propose de « créer » ou de « se
 * connecter », gestes qui ne résoudraient pas la cause.
 */
export function raisonFicheEntreprise(etat: "introuvable" | "hors_perimetre"): RaisonFiche {
  if (etat === "introuvable") {
    return {
      titre: "Entreprise introuvable",
      description:
        "Aucun dossier ne porte cet identifiant : il a peut-être été supprimé, ou l'adresse a été recopiée partiellement. Le portefeuille, lui, reste complet.",
      retour: true,
    };
  }
  return {
    titre: "Accès non autorisé",
    description:
      "Cette entreprise existe, mais elle n'est pas rattachée à votre cabinet : la listing du portefeuille ne montre que les dossiers auxquels vous avez accès.",
    retour: true,
  };
}
