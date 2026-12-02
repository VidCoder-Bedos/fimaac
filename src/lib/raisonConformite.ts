/**
 * P120 — Un dossier vide n'est pas un dossier conforme.
 *
 * L'atelier de conformité affichait deux choses fausses sur un dossier sans
 * écriture, et une félicitation non méritée dans un autre cas :
 *
 *   1. le compteur « Conformes » retenait `score >= 80 && issues === 0` — or sur
 *      un dossier **sans aucune écriture**, les contrôles C1…C9 passent sur le
 *      vide (103 « OK! », 0 écart) et le score monte à 100. Un dossier qui n'a
 *      jamais comptabilisé était donc « conforme » ;
 *   2. la carte d'un tel dossier affichait son anneau de score à 100 %, sans
 *      mention du fait qu'il n'y a rien à évaluer ;
 *   3. l'onglet Anomalies affichait « Aucune anomalie 🎉 » dès que
 *      `openIssues === 0`, alors que `openIssues` ne compte que les anomalies
 *      **déclarées** par le cabinet : les écarts de cohérence (C1…C9) et du plan
 *      normatif ne sont pas dans ce nombre. Un dossier avec 19 écarts de
 *      cohérence et aucune anomalie déclarée recevait la félicitation.
 *
 * Mesures sur la démonstration :
 *
 *   SARL Technologie Lomé   : 102 écritures · 19 écarts C1…C9 · 0 ko normatif · 1 anomalie déclarée
 *   Distribution Golfe SARL :   0 écriture  ·  0 écart       · 0 ko normatif · 2 anomalies déclarées
 */

/** Ce qu'il faut pour dire qu'un dossier est conforme — et le vide n'y suffit pas. */
export function estConformeDossier(d: { entries: number; score: number | null; issues: number }): boolean {
  if (d.entries <= 0 || d.score === null) return false;
  return d.score >= 80 && d.issues === 0;
}

interface ContexteAnomalies {
  /** Anomalies **déclarées** (constats du cabinet, `complianceIssues` non résolues). */
  declarees: number;
  koCoherence: number;
  koNormatif: number;
  avertissements: number;
  /** Écritures du dossier — sans elles, aucun contrôle n'a de sens. */
  ecritures: number;
}

interface RaisonAnomalies {
  titre: string;
  description: string;
  /** `ok` : la seule félicitation vraie. `attention` : des écarts existent. `neutre` : rien à évaluer. */
  ton: "ok" | "attention" | "neutre";
}

/**
 * Pourquoi l'onglet Anomalies est vide — et si c'est une bonne nouvelle.
 * Quatre cas : rien à évaluer, des écarts de contrôle, des avertissements
 * seulement, ou la conformité réellement atteinte.
 */
export function raisonAnomalies(ctx: ContexteAnomalies): RaisonAnomalies | null {
  if (ctx.declarees > 0) return null; // la liste n'est pas vide : aucune raison à donner

  if (ctx.ecritures === 0) {
    return {
      titre: "Rien à contrôler",
      description:
        "Ce dossier n'a aucune écriture : les contrôles C1…C9 passent sur le vide et leur « OK! » ne prouve rien. Saisissez ou importez des écritures pour que la conformité veuille dire quelque chose.",
      ton: "neutre",
    };
  }

  const ecarts = ctx.koCoherence + ctx.koNormatif;
  if (ecarts > 0) {
    return {
      titre: "Aucune anomalie déclarée — mais des écarts ouverts",
      description: `${ctx.koCoherence} écart(s) de cohérence et ${ctx.koNormatif} écart(s) de plan normatif ne sont pas des anomalies déclarées : ils se corrigent dans les onglets C1…C9 et Plan normatif, pas ici.`,
      ton: "attention",
    };
  }

  if (ctx.avertissements > 0) {
    return {
      titre: "Aucune anomalie déclarée",
      description: `${ctx.avertissements} avertissement(s) restent dans les contrôles C1…C9 : rien n'est faux, mais tout n'est pas vérifié.`,
      ton: "attention",
    };
  }

  return {
    titre: "Aucune anomalie 🎉",
    description: `Aucune anomalie déclarée, aucun écart dans les contrôles C1…C9 ni dans le plan normatif — sur ${ctx.ecritures} écriture(s).`,
    ton: "ok",
  };
}

/** Pourquoi le portefeuille est vide : il n'y a aucun dossier client à évaluer. */
export function raisonPortefeuilleVide(): { titre: string; description: string } {
  return {
    titre: "Aucune entreprise à évaluer",
    description:
      "L'atelier évalue les dossiers de votre cabinet. Créez un dossier dans « Entreprises » — la conformité se calcule ensuite à chaque écriture, sans geste de votre part.",
  };
}
