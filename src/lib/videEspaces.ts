import { texteur, type Langue } from "./i18n";

/**
 * P122 — Les trois derniers vides de l'item 14, et la clôture de cet item.
 *
 * Il ne restait que des écrans à un seul état vide, tous à un ou deux mots :
 *
 *   · **Plateforme › Cabinets** : « Aucun cabinet » servait deux situations —
 *     aucun cabinet inscrit, et une recherche qui ne trouve rien (le défaut de
 *     P105/P111/P118, encore une fois) — sans nommer le geste ;
 *   · **Plateforme › Cabinet (détail)** : « Aucune entreprise » sur le
 *     portefeuille d'un cabinet, sans dire que ce portefeuille se remplit
 *     **chez le cabinet**, pas depuis la plateforme ;
 *   · **Assistant IA** : « Aucune entreprise » sans dire que l'assistant répond
 *     **sur un dossier** : ses chiffres viennent des écritures de ce dossier.
 */

interface RaisonListe {
  titre: string;
  description: string;
  reinitialiser: boolean;
}

/**
 * Pourquoi la liste des cabinets est vide. Deux causes : aucun cabinet inscrit
 * (l'inscription se fait côté plateforme) ou une recherche sans résultat (le
 * geste est de l'effacer). La recherche est citée telle quelle.
 */
export function raisonListeCabinets(total: number, filtres: number, recherche: string, langue: Langue = "fr"): RaisonListe | null {
  if (filtres > 0) return null;
  const tr = texteur(langue);
  const q = (recherche || "").trim();
  if (total === 0) {
    return {
      titre: tr("adminCabinets.aucunInscrit"),
      description:
        tr("adminCabinets.aucunInscritInfo"),
      reinitialiser: false,
    };
  }
  return {
    titre: q ? tr("adminCabinets.pasCorrespondance", { q }) : tr("adminCabinets.aucunAffiche"),
    description: tr("adminCabinets.rechercheInfo", { n: total }),
    reinitialiser: true,
  };
}

/** Le portefeuille d'un cabinet est vide : c'est le cabinet qui le remplit. */
export function raisonPortefeuilleCabinet(langue: Langue = "fr"): { titre: string; description: string } {
  const tr = texteur(langue);
  return {
    titre: tr("adminCabinets.portefeuilleVide"),
    description:
      tr("adminCabinets.portefeuilleVideInfo"),
  };
}

/** L'assistant IA répond sur un dossier : sans dossier, il n'a rien à lire. */
export function raisonAssistantSansDossier(): { titre: string; description: string } {
  return {
    titre: "Aucune entreprise sélectionnée",
    description:
      "L'assistant répond sur un dossier précis : ses chiffres viennent des écritures de ce dossier, de ses échéances et de ses anomalies. Choisissez un dossier dans l'en-tête — et une question générale sera signalée comme non vérifiée plutôt qu'inventée.",
  };
}
