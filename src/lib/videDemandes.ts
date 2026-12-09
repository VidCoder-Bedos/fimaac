/**
 * P116 — Un écran vide dit d'où vient ce qu'il attend.
 *
 * L'écran Demandes porte cinq listes, et quatre d'entre elles s'affichaient
 * vides avec deux mots : « Aucun modèle », « Aucun paiement demandé ». Un écran
 * vide n'est pas un constat, c'est une **question** : d'où vient cette liste ?
 * Qui la remplit ? Que puis-je faire d'ici ?
 *
 * Repris de la P109 (« un verdict sans geste ne sert qu'à constater ») et de la
 * P111 (« un filtre ne félicite pas ») : chaque vide nomme (1) ce qu'est la
 * liste, (2) d'où elle vient, (3) le geste — ou dit franchement qu'il n'y en a
 * pas ici parce que la liste vient d'ailleurs.
 *
 * Les deux vides mesurés sur la démo : « Demandes clients » de la société 1 (0)
 * et « Paiements fiscaux » de la société 2 (0).
 */

import type { Langue } from "./i18n";

/** Les onglets de l'écran Demandes qui ont un état vide à nommer. */
type OngletDemandes = "docs" | "templates" | "tax" | "client";

interface RaisonVideDemandes {
  titre: string;
  description: string;
  /** Le libellé du bouton qui remplit la liste depuis cet écran ; `null` si elle vient d'ailleurs. */
  geste: string | null;
}

/**
 * Le vide d'un onglet : ce qu'est la liste, d'où elle vient, le geste s'il existe
 * **dans cet écran**. Les demandes clients viennent du portail : proposer un
 * bouton « créer » y serait un geste qui ne remplit rien.
 */
export function raisonVideDemandes(onglet: OngletDemandes, langue: Langue = "fr"): RaisonVideDemandes {
  if (langue === "en") {
    switch (onglet) {
      case "docs": return { titre: "No document request", description: "A request tells the client which document is missing, for which period and by when. It appears in their portal, where they upload the document; follow its status here until it is received.", geste: "Request a document" };
      case "templates": return { titre: "No entry template", description: "A template records a recurring entry (rent, payroll, VAT) with its accounts and standard amounts. Running it produces a draft to review — never an automatic validation.", geste: "Create a template" };
      case "tax": return { titre: "No tax payment requested", description: "A payment request tells the client which tax to pay, on what basis, by which method and by what deadline. Marking it paid records the settlement: no entry is posted here.", geste: "Request a payment" };
      case "client": return { titre: "No client request received", description: "These requests originate in the client portal — formalities, documents, questions. The firm receives and processes them here; it does not create them. There is nothing to do until the client makes a request.", geste: null };
    }
  }
  switch (onglet) {
    case "docs":
      return {
        titre: "Aucune demande documentaire",
        description:
          "Une demande dit au client quelle pièce manque, pour quelle période et pour quand. Elle apparaît dans son portail, il y dépose le document, et vous suivez ici son statut jusqu'à « Reçue ».",
        geste: "Demander une pièce",
      };
    case "templates":
      return {
        titre: "Aucun modèle d'écriture",
        description:
          "Un modèle enregistre une écriture récurrente (loyer, salaires, TVA) avec ses comptes et ses montants types. L'exécuter produit un brouillon à relire — jamais une validation automatique.",
        geste: "Créer un modèle",
      };
    case "tax":
      return {
        titre: "Aucun paiement fiscal demandé",
        description:
          "Une demande de paiement dit au client quel impôt régler, sur quelle base, par quel moyen et pour quelle échéance. La marquer « payé » constate le règlement : aucune écriture n'est passée ici.",
        geste: "Demander un paiement",
      };
    case "client":
      return {
        titre: "Aucune demande client reçue",
        description:
          "Ces demandes naissent dans le portail client — formalités, actes, questions. Le cabinet les reçoit ici et les fait avancer ; il ne les crée pas. Rien à faire tant que le client n'a rien demandé.",
        geste: null,
      };
  }
}

/**
 * Le vide de l'écran entier, avant même ses listes : aucune entreprise
 * sélectionnée. Même défaut, même correction — la phrase dit où choisir.
 */
export function raisonSansDossier(langue: Langue = "fr"): { titre: string; description: string } {
  if (langue === "en") return { titre: "No company selected", description: "Choose a client file in the header: requests, templates and payments are always shown file by file, never all at once." };
  return {
    titre: "Aucune entreprise sélectionnée",
    description:
      "Choisissez un dossier dans l'en-tête : demandes, modèles et paiements se lisent toujours dossier par dossier, jamais tous à la fois.",
  };
}
