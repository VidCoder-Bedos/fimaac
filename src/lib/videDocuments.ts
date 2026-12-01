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
export function raisonVideDocuments(ctx: ContexteVideDocuments): RaisonVideDocuments | null {
  if (ctx.filtrees > 0) return null;
  const q = (ctx.recherche || "").trim();
  const total = Math.max(0, ctx.total);
  const sel = (ctx.libelleSelection || "").trim();

  // 1. Une recherche qui ne trouve rien : le dossier n'est pas vide, la recherche si.
  if (q) {
    return {
      titre: `Aucune pièce ne correspond à « ${q} »`,
      description: ctx.aClasser
        ? `${ctx.nonClasse} pièce(s) restent à classer — la recherche porte sur le nom, l'auteur du dépôt et les données lues.`
        : `${total} pièce(s) dans ce dossier — la recherche porte sur le nom, l'auteur du dépôt et les données lues.`,
      geste: "effacer_recherche",
    };
  }

  // 2. « À classer » vide : la seule félicitation vraie (et elle dit sur quoi).
  if (ctx.aClasser) {
    return {
      titre: "Rien à classer 🎉",
      description: `${total} pièce(s) dans ce dossier, toutes catégorisées. Une pièce non classée ne peut être ni imputée ni rapprochée.`,
      geste: null,
    };
  }

  // 3. Un dossier ouvert qui ne contient rien : il faut le nommer.
  if (sel) {
    return {
      titre: `Aucune pièce dans « ${sel} »`,
      description: `${total} pièce(s) existent dans le dossier client, classées ailleurs.`,
      geste: "vider_selection",
    };
  }

  // 4. Le dossier client n'a jamais rien reçu.
  return {
    titre: "Aucune pièce dans ce dossier",
    description:
      "Téléversez vos premières pièces : elles se rangent par exercice, puis par mois, puis par catégorie — et le client peut aussi les déposer depuis son portail.",
    geste: "televerser",
  };
}

/** Le vide de l'écran entier, avant toute liste : aucun dossier client choisi. */
export function raisonSansDossierDocumente(): { titre: string; description: string } {
  return {
    titre: "Aucune entreprise sélectionnée",
    description:
      "Choisissez un dossier dans l'en-tête : les pièces se classent et s'adressent toujours dossier par dossier.",
  };
}
