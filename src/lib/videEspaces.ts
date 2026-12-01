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
export function raisonListeCabinets(total: number, filtres: number, recherche: string): RaisonListe | null {
  if (filtres > 0) return null;
  const q = (recherche || "").trim();
  if (total === 0) {
    return {
      titre: "Aucun cabinet inscrit",
      description:
        "La plateforme ne montre que les cabinets déjà inscrits. Un cabinet apparaît ici dès qu'il crée son espace — avec son abonnement, son portefeuille et ses utilisateurs.",
      reinitialiser: false,
    };
  }
  return {
    titre: q ? `Aucun cabinet ne correspond à « ${q} »` : "Aucun cabinet affiché",
    description: `${total} cabinet(s) sont inscrits — la recherche porte sur le nom du cabinet.`,
    reinitialiser: true,
  };
}

/** Le portefeuille d'un cabinet est vide : c'est le cabinet qui le remplit. */
export function raisonPortefeuilleCabinet(): { titre: string; description: string } {
  return {
    titre: "Aucune entreprise dans ce cabinet",
    description:
      "Un dossier client se crée depuis l'espace du cabinet, pas depuis la plateforme. Ce tableau se remplira de lui-même ; l'accès portail de chaque entreprise y est alors indiqué.",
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
