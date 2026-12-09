/**
 * P119 — Un dossier de pièces dit lequel est vide, et pourquoi.
 *
 * L'écran Documents n'avait **une** phrase pour cinq situations :
 *
 *   `aClasser ? "Rien à classer 🎉" : "Aucune pièce dans ce dossier"`
 *
 * Or « aucune pièce » peut vouloir dire : le dossier n'a jamais rien reçu ; un
 * dossier (exercice › mois › catégorie) précis est vide alors que les autres non ;
 * une recherche ne trouve rien ; ou « à classer » est vide — le seul cas où la
 * félicitation est vraie. Le défaut corrigé en P105 puis P111/P118, resté ici,
 * avec une variante : quand une **sélection** cache tout, la phrase ne dit même
 * pas laquelle (« ce dossier » ne désigne rien de nommé).
 *
 * Règle : l'ordre de lecture suit les gestes de l'utilisateur — la recherche
 * d'abord (c'est le geste le plus récent), puis le dossier ouvert, puis le
 * dossier entier.
 */

import type { Langue } from "./i18n";

interface ContexteVideDocuments {
  /** Toutes les pièces du dossier client. */
  total: number;
  /** Pièces actuellement affichées (après recherche et sélection). */
  filtrees: number;
  /** Pièces du dossier sans catégorie. */
  nonClasse: number;
  /** Vue « À classer » active. */
  aClasser: boolean;
  recherche: string;
  /** Libellé du dossier ouvert (« Exercice 2026 › Mars › Achats »), vide si aucun. */
  libelleSelection?: string;
}

type GesteVideDocuments = "televerser" | "effacer_recherche" | "vider_selection";

interface RaisonVideDocuments {
  titre: string;
  description: string;
  geste: GesteVideDocuments | null;
}

/**
 * Pourquoi la liste de pièces est vide. Rend `null` dès qu'une pièce est
 * affichée : aucune raison à donner.
 */
export function raisonVideDocuments(ctx: ContexteVideDocuments, langue: Langue = "fr"): RaisonVideDocuments | null {
  const en = langue === "en";
  if (ctx.filtrees > 0) return null;
  const q = (ctx.recherche || "").trim();
  const total = Math.max(0, ctx.total);
  const sel = (ctx.libelleSelection || "").trim();

  // 1. Une recherche qui ne trouve rien : le dossier n'est pas vide, la recherche si.
  if (q) {
    return {
      titre: en ? `No document matches “${q}”` : `Aucune pièce ne correspond à « ${q} »`,
      description: ctx.aClasser
        ? (en ? `${ctx.nonClasse} document(s) remain to be filed — search covers the name, uploader and extracted data.` : `${ctx.nonClasse} pièce(s) restent à classer — la recherche porte sur le nom, l'auteur du dépôt et les données lues.`)
        : (en ? `${total} document(s) in this client file — search covers the name, uploader and extracted data.` : `${total} pièce(s) dans ce dossier — la recherche porte sur le nom, l'auteur du dépôt et les données lues.`),
      geste: "effacer_recherche",
    };
  }

  // 2. « À classer » vide : la seule félicitation vraie (et elle dit sur quoi).
  if (ctx.aClasser) {
    return {
      titre: en ? "Nothing to file 🎉" : "Rien à classer 🎉",
      description: en ? `${total} document(s) in this client file, all categorised. An unfiled document cannot be posted or reconciled.` : `${total} pièce(s) dans ce dossier, toutes catégorisées. Une pièce non classée ne peut être ni imputée ni rapprochée.`,
      geste: null,
    };
  }

  // 3. Un dossier ouvert qui ne contient rien : il faut le nommer.
  if (sel) {
    return {
      titre: en ? `No document in “${sel}”` : `Aucune pièce dans « ${sel} »`,
      description: en ? `${total} document(s) in the client file are filed elsewhere.` : `${total} pièce(s) existent dans le dossier client, classées ailleurs.`,
      geste: "vider_selection",
    };
  }

  // 4. Le dossier client n'a jamais rien reçu.
  return {
    titre: en ? "No document in this client file" : "Aucune pièce dans ce dossier",
    description: en
      ? "Upload your first documents: they are filed by financial year, then month, then category — and the client can also upload them from their portal."
      : "Téléversez vos premières pièces : elles se rangent par exercice, puis par mois, puis par catégorie — et le client peut aussi les déposer depuis son portail.",
    geste: "televerser",
  };
}

/** Le vide de l'écran entier, avant toute liste : aucun dossier client choisi. */
export function raisonSansDossierDocumente(langue: Langue = "fr"): { titre: string; description: string } {
  const en = langue === "en";
  return {
    titre: en ? "No company selected" : "Aucune entreprise sélectionnée",
    description: en
      ? "Choose a client file in the header: documents are always filed and addressed by client file."
      : "Choisissez un dossier dans l'en-tête : les pièces se classent et s'adressent toujours dossier par dossier.",
  };
}
