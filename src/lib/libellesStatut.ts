// ============================================================================
// FIMAAC — P199 : les statuts sont des données, leurs étiquettes sont des mots
//
// `ui.tsx` portait une seule table : le code, sa couleur et son libellé
// français. Un badge disait donc « Validée » à un lecteur anglais, et la
// traduction d'un écran ne pouvait rien y changer — le mot ne venait pas de
// l'écran.
//
// Ici : les **codes** et leurs deux étiquettes. La couleur reste dans `ui.tsx`
// (c'est de la présentation), mais la liste des codes est la même : la garde
// P199 vérifie que les deux tables parlent des mêmes statuts.
//
// Un code inconnu s'affiche **tel qu'il est enregistré**, dans les deux langues.
// Aucune fonction de ce module n'écrit en base.
// ============================================================================

import type { Langue } from "./i18n";

const STATUTS = {
  draft: { fr: "Brouillon", en: "Draft" },
  in_review: { fr: "En revue", en: "In review" },
  validated: { fr: "Validée", en: "Validated" },
  rejected: { fr: "Rejetée", en: "Rejected" },
  cancelled: { fr: "Annulée", en: "Cancelled" },
  pending: { fr: "En attente", en: "Pending" },
  in_progress: { fr: "En cours", en: "In progress" },
  ready: { fr: "Prête", en: "Ready" },
  submitted: { fr: "Déposée", en: "Filed" },
  paid: { fr: "Payée", en: "Paid" },
  overdue: { fr: "En retard", en: "Overdue" },
  not_applicable: { fr: "N/A", en: "N/A" },
  todo: { fr: "À faire", en: "To do" },
  done: { fr: "Terminée", en: "Done" },
  review: { fr: "Revue", en: "Review" },
  open: { fr: "Ouvert", en: "Open" },
  closed: { fr: "Clôturé", en: "Closed" },
  answered: { fr: "Répondu", en: "Answered" },
  trialing: { fr: "Essai", en: "Trial" },
  active: { fr: "Actif", en: "Active" },
  past_due: { fr: "En retard", en: "Past due" },
  uploaded: { fr: "Téléversé", en: "Uploaded" },
  processing: { fr: "Traitement", en: "Processing" },
  extracted: { fr: "Extrait", en: "Extracted" },
  archived: { fr: "Archivé", en: "Archived" },
} as const;

/** Vrai pour un code de la table — un code inconnu reste affichable, mais n'est pas « connu ». */
function estStatutConnu(status: string): status is keyof typeof STATUTS {
  return Object.prototype.hasOwnProperty.call(STATUTS, status);
}

/**
 * Le libellé d'un statut dans une langue.
 *
 * Repli sur le **code** : une trace, un import ou une donnée ancienne qui porte
 * un statut inconnu doit rester lisible — pas devenir un badge vide.
 */
export function libelleStatut(status: string, langue: Langue = "fr"): string {
  if (!estStatutConnu(status)) return status;
  return STATUTS[status][langue === "en" ? "en" : "fr"];
}
