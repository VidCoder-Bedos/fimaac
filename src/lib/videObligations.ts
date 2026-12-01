/**
 * P111 — Un filtre ne félicite pas.
 *
 * L'écran Obligations affichait, quel que soit le cas, « Aucune obligation —
 * Toutes les obligations sont à jour 🎉 » dès que la liste filtrée était vide.
 * Or trois situations y tombent : le dossier n'a rien, un filtre (`?etat=`,
 * `?categorie=` depuis la P104) cache tout, ou tout est réellement terminé. La
 * même phrase ne peut pas dire les trois — et féliciter pour un filtre actif
 * fait exactement ce que la P105 a corrigé ailleurs.
 */

interface FiltresObligations {
  /** `all` ou une catégorie réelle. */
  categorie: string;
  /** `all` ou un statut du vocabulaire de l'écran. */
  etat: string;
}

interface RaisonVide {
  titre: string;
  description: string;
  /** Vrai si retirer les filtres ferait réapparaître des obligations. */
  reinitialiser: boolean;
}

/**
 * Pourquoi la liste est vide — et le dire juste.
 *
 * `total` : obligations du dossier **avant** filtre ; `filtrees` : celles qui
 * passent le filtre. Un libellé lisible est passé pour la catégorie et l'état,
 * afin que la phrase parle la langue de l'écran et non celle de l'URL.
 */
export function raisonVideObligations(
  total: number,
  filtrees: number,
  filtres: FiltresObligations,
  libelles: { categorie: string; etat: string },
): RaisonVide | null {
  if (filtrees > 0) return null;

  const filtre = filtres.categorie !== "all" || filtres.etat !== "all";

  // Un filtre actif explique le vide : on le nomme, avec ce qu'il cache.
  if (filtre && total > 0) {
    const morceaux: string[] = [];
    if (filtres.categorie !== "all") morceaux.push(`catégorie « ${libelles.categorie} »`);
    if (filtres.etat !== "all") morceaux.push(`statut « ${libelles.etat} »`);
    return {
      titre: "Aucune obligation ne correspond à ces filtres",
      description: `${total} obligation(s) existent hors filtre — ${morceaux.join(" et ")}. Retirez les filtres pour les revoir.`,
      reinitialiser: true,
    };
  }

  // Le dossier lui-même est vide : il n'y a rien à féliciter.
  if (total === 0) {
    return {
      titre: "Aucune obligation pour ce dossier",
      description:
        "Les obligations viennent du catalogue réglementaire et de l'exercice du dossier : vérifiez l'entreprise sélectionnée, puis l'exercice ouvert.",
      reinitialiser: false,
    };
  }

  // Ici, et seulement ici, la phrase est vraie.
  return {
    titre: "Tout est à jour",
    description: `Les ${total} obligation(s) de ce dossier sont terminées. 🎉`,
    reinitialiser: false,
  };
}
