// ============================================================================
// FIMAAC — La politique de tiers : du cabinet au dossier (P84)
//
// La P79 a donné à **un dossier** le droit d'exiger un tiers avant validation.
// Un cabinet, lui, applique la même règle à ses cinquante dossiers : la régler
// cinquante fois, c'est ne pas la régler. Ici la résolution est écrite une fois
// — dossier d'abord, cabinet ensuite, silence sinon — et tout le monde
// (validation, écran de réglage, message) la lit au même endroit.
// ============================================================================

import type { Company, Organization } from "./types";

export type OriginePolitique = "dossier" | "cabinet" | "aucune";

export interface PolitiqueTiers {
  /** Faut-il un tiers sur chaque ligne 40x/41x pour valider une pièce ? */
  exige: boolean;
  /** D'où vient la réponse : réglage du dossier, du cabinet, ou nulle part. */
  origine: OriginePolitique;
}

/**
 * Résout la politique applicable à un dossier.
 *
 * Un réglage **explicite** du dossier (`true` comme `false`) prime sur celui du
 * cabinet : un dossier qui a dit « non » ne se fait pas forcer la main par un
 * changement de cabinet, et c'est ce qui rend la règle prévisible.
 */
export function politiqueTiersDe(
  societe: Pick<Company, "exigerTiersALaValidation"> | null | undefined,
  organisation?: Pick<Organization, "exigerTiersALaValidation"> | null,
): PolitiqueTiers {
  if (societe && typeof societe.exigerTiersALaValidation === "boolean") {
    return { exige: societe.exigerTiersALaValidation, origine: "dossier" };
  }
  if (organisation && typeof organisation.exigerTiersALaValidation === "boolean") {
    return { exige: organisation.exigerTiersALaValidation, origine: "cabinet" };
  }
  return { exige: false, origine: "aucune" };
}

/** Le libellé prêt à afficher : « hérité du cabinet » ne se devine pas. */
export function libelleOrigine(origine: OriginePolitique): string {
  if (origine === "dossier") return "réglé sur ce dossier";
  if (origine === "cabinet") return "hérité du cabinet";
  return "aucune règle : la saisie signale sans bloquer";
}
