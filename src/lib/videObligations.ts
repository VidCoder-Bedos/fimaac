/**
 * P111 — Un filtre ne félicite pas.
 *
 * L'écran Obligations affichait, quel que soit le cas, « Aucune obligation —
 * Toutes les obligations sont à jour 🎉 » dès que la liste filtrée était vide.
 * Or trois situations y tombent : le dossier n'a rien, un filtre (`?etat=`,
 * `?categorie=` depuis la P104) cache tout, ou tout est réellement terminé. La
 * même phrase ne peut pas dire les trois — et féliciter pour un filtre actif
 * fait exactement ce que la P105 a corrigé ailleurs.
 *
 * P203 — et ces trois phrases se disent dans la langue du dossier. Elles
 * vivaient ici, en français, alors que l'écran qui les affiche est traduit :
 * un écran anglais rendait « Tout est à jour ». La langue est donc un dernier
 * paramètre, avec le français pour défaut (aucun appelant existant ne change).
 */
import type { Langue } from "./i18n";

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
 * Les mots de la bibliothèque, dans les deux langues.
 *
 * Le vocabulaire reste ici et non dans le catalogue des écrans : ces phrases
 * sont un **raisonnement** (« pourquoi c'est vide »), pas un libellé qu'un
 * écran compose. Elles sont paramétrées par des valeurs, jamais recopiées.
 */
const MOTS: Record<Langue, {
  filtreTitre: string;
  filtreDetail: (total: number, morceaux: string) => string;
  morceauCategorie: (nom: string) => string;
  morceauEtat: (nom: string) => string;
  et: string;
  dossierTitre: string;
  dossierDetail: string;
  jourTitre: string;
  jourDetail: (total: number) => string;
}> = {
  fr: {
    filtreTitre: "Aucune obligation ne correspond à ces filtres",
    filtreDetail: (total, morceaux) => `${total} obligation(s) existent hors filtre — ${morceaux}. Retirez les filtres pour les revoir.`,
    morceauCategorie: (nom) => `catégorie « ${nom} »`,
    morceauEtat: (nom) => `statut « ${nom} »`,
    et: " et ",
    dossierTitre: "Aucune obligation pour ce dossier",
    dossierDetail: "Les obligations viennent du catalogue réglementaire et de l'exercice du dossier : vérifiez l'entreprise sélectionnée, puis l'exercice ouvert.",
    jourTitre: "Tout est à jour",
    jourDetail: (total) => `Les ${total} obligation(s) de ce dossier sont terminées. 🎉`,
  },
  en: {
    filtreTitre: "No obligation matches these filters",
    filtreDetail: (total, morceaux) => `${total} obligation(s) exist outside the filter — ${morceaux}. Clear the filters to see them again.`,
    morceauCategorie: (nom) => `category “${nom}”`,
    morceauEtat: (nom) => `status “${nom}”`,
    et: " and ",
    dossierTitre: "No obligation for this file",
    dossierDetail: "Obligations come from the regulatory catalogue and the file's financial year: check the selected company, then the open financial year.",
    jourTitre: "Everything is up to date",
    jourDetail: (total) => `All ${total} obligation(s) in this file are complete. 🎉`,
  },
};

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
  langue: Langue = "fr",
): RaisonVide | null {
  const mots = MOTS[langue] ?? MOTS.fr;
  if (filtrees > 0) return null;

  const filtre = filtres.categorie !== "all" || filtres.etat !== "all";

  // Un filtre actif explique le vide : on le nomme, avec ce qu'il cache.
  if (filtre && total > 0) {
    const morceaux: string[] = [];
    if (filtres.categorie !== "all") morceaux.push(mots.morceauCategorie(libelles.categorie));
    if (filtres.etat !== "all") morceaux.push(mots.morceauEtat(libelles.etat));
    return {
      titre: mots.filtreTitre,
      description: mots.filtreDetail(total, morceaux.join(mots.et)),
      reinitialiser: true,
    };
  }

  // Le dossier lui-même est vide : il n'y a rien à féliciter.
  if (total === 0) {
    return { titre: mots.dossierTitre, description: mots.dossierDetail, reinitialiser: false };
  }

  // Ici, et seulement ici, la phrase est vraie.
  return { titre: mots.jourTitre, description: mots.jourDetail(total), reinitialiser: false };
}
