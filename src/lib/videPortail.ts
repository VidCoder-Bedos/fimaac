/**
 * P121 — Le portail client dit la vérité, y compris quand il n'a rien à montrer.
 *
 * Quatre écrans du portail (`…Portail`) affichaient six vides à un ou deux mots :
 * « Aucune entreprise associée » (×4), « Aucun document », « Aucune demande en
 * attente », « Aucune demande ». Et l'écran **Factures** ne lisait pas les
 * factures : il affichait l'état vide **inconditionnellement**, alors que le
 * magasin en contient (`db.invoices`) — le portail affirmait « aucune facture »
 * quoi qu'il arrive.
 *
 * Un seul écran a le droit de n'avoir aucune facture : celui du client dont le
 * cabinet n'a rien émis. Une facture **en brouillon** reste interne au cabinet
 * (même règle que P116 : un brouillon n'est pas une validation) — le portail le
 * dit au lieu de laisser croire que rien n'existe.
 *
 * Mesures sur la démonstration :
 *   client@distgolfe.demo · co-demo-2 : 0 document · 1 demande du cabinet (en retard)
 *                                       · 2 demandes propres · 0 facture émise
 *                                       · 1 facture en brouillon (org-cabinet-demo)
 */

interface RaisonPortail {
  titre: string;
  description: string;
  /** Le libellé du bouton qui remplit l'écran ; `null` quand le geste n'appartient pas au client. */
  geste: string | null;
}

/**
 * Le compte portail n'est rattaché à aucune entreprise : seul le cabinet peut le
 * rattacher, donc il n'y a pas de geste côté client — la phrase dit à qui parler.
 */
export function raisonSansEntreprisePortail(): RaisonPortail {
  return {
    titre: "Compte portail non rattaché",
    description:
      "Ce compte client n'est rattaché à aucun dossier : c'est le cabinet qui le relie à une entreprise. Demandez-lui le rattachement — vos documents, vos demandes et vos factures apparaîtront ensuite ici.",
    geste: null,
  };
}

/** Aucun document déposé : le geste est la zone de dépôt juste au-dessus. */
export function raisonVideDocumentsPortail(): RaisonPortail {
  return {
    titre: "Aucun document déposé",
    description:
      "La zone ci-dessus accepte PDF, JPG, PNG et Excel. Le cabinet reçoit vos pièces, les range par exercice et par mois, puis les impute : vous n'avez rien d'autre à cocher ici.",
    geste: "Téléverser",
  };
}

/**
 * Le cabinet n'a rien demandé à ce client. Aucun geste de ce côté : la demande
 * naît chez le cabinet, pas dans le portail.
 */
export function raisonVideDemandesCabinet(): RaisonPortail {
  return {
    titre: "Votre cabinet ne vous a rien demandé",
    description:
      "Quand une pièce lui manquera, la demande apparaîtra ici avec sa période, son échéance et un bouton « Fournir » — et vous pourrez la déposer sans quitter cet écran.",
    geste: null,
  };
}

/** Aucune demande propre : le client est l'auteur du geste, il est donc proposé. */
export function raisonVideMesDemandes(): RaisonPortail {
  return {
    titre: "Aucune demande",
    description:
      "Une demande est une formalité ou un acte confié au cabinet — attestation, modification statutaire, liasse… Vous suivez son statut ici et vous échangez par messages jusqu'à la livraison.",
    geste: "Nouvelle demande",
  };
}

/**
 * Aucune facture émise. Les brouillons sont comptés **à part** : ce sont des
 * documents internes au cabinet, et les taire tout en les excluant serait un
 * mensonge par omission (ils existent, ils ne sont simplement pas émis).
 */
export function raisonVideFactures(facturesEmises: number, brouillons: number): RaisonPortail | null {
  if (facturesEmises > 0) return null;
  const brouillon = brouillons > 0
    ? ` ${brouillons} facture(s) en brouillon existent côté cabinet : un brouillon n'est pas une facture émise, il n'apparaît ici qu'une fois émis.`
    : "";
  return {
    titre: "Aucune facture émise",
    description: `Le cabinet n'a pas encore émis de facture d'honoraires pour ce dossier.${brouillon}`,
    geste: null,
  };
}
