// ============================================================================
// FIMAAC — P178 : un seuil fiscal n'est pas une constante du code
//
// Deux valeurs fiscales vivaient en dur dans le code : le seuil de CA de la
// trimestrialité de TVA (27 bis) et la durée de report des déficits (27 ter).
// Elles changent par la loi, pas par une livraison — et un cabinet qui obtient
// du fisc une autre valeur ne pouvait rien faire d'autre que demander une
// modification du logiciel.
//
// Règle posée ici : ces seuils s'attachent à la **règle qui les porte**, s'y
// règlent à l'écran et se tracent ; les constantes du code ne sont plus qu'un
// **repli nommé** (« valeur par défaut »), jamais une vérité cachée. Aucune
// fonction de ce module n'écrit en base.
// ============================================================================
import { REPORT_DEFICIT_ANNEES_DEFAUT } from "./fiscalite";
import { SEUIL_TRIMESTRIEL_DEFAUT } from "./tvaPeriodicite";

/** Repli du seuil de CA au-delà duquel la trimestrialité TVA se re-vérifie. */
export const SEUIL_TVA_DEFAUT = SEUIL_TRIMESTRIEL_DEFAUT;
/** Repli de la durée de report des déficits, en années. */
export const REPORT_DEFICIT_DEFAUT = REPORT_DEFICIT_ANNEES_DEFAUT;

/** Les deux paramètres qu'une règle peut porter, et le code qui les porte. */
type ParametreRegle = "seuilTvaTrimestrielle" | "reportDeficitAnnees";

const PORTEURS: Record<ParametreRegle, string> = {
  seuilTvaTrimestrielle: "TVA",
  reportDeficitAnnees: "IS",
};

const LIBELLES_PARAMETRE: Record<ParametreRegle, string> = {
  seuilTvaTrimestrielle: "seuil de trimestrialité",
  reportDeficitAnnees: "durée de report des déficits",
};

/**
 * Vérifie qu'un paramètre peut être écrit sur cette règle.
 *
 * `null` est **valide** : c'est le retour au défaut, et il se trace comme un
 * changement. Le refus est toujours nommé — un nombre négatif, une durée de
 * 2,5 ans ou un seuil posé sur l'IS n'ont pas de sens.
 */
export function validerParametreRegle(
  parametre: string,
  code: string,
  valeur: unknown,
): { ok: boolean; error?: string; valeur?: number | null } {
  const porte = PORTEURS[parametre as ParametreRegle];
  if (!porte) return { ok: false, error: `Paramètre inconnu : ${parametre}.` };
  if (code !== porte) {
    return { ok: false, error: `« ${LIBELLES_PARAMETRE[parametre as ParametreRegle]} » ne se règle pas sur une règle ${code} : il appartient à la règle ${porte}.` };
  }
  if (valeur === null || valeur === undefined) return { ok: true, valeur: null };
  const n = typeof valeur === "number" ? valeur : Number.NaN;
  if (!Number.isFinite(n)) return { ok: false, error: `Valeur refusée : « ${String(valeur)} » n'est pas un nombre.` };
  if (parametre === "reportDeficitAnnees") {
    if (!Number.isInteger(n) || n < 1 || n > 30) {
      return { ok: false, error: "Durée de report refusée : un nombre entier d'années, entre 1 et 30." };
    }
    return { ok: true, valeur: n };
  }
  if (n <= 0) return { ok: false, error: "Seuil refusé : un montant strictement positif." };
  return { ok: true, valeur: Math.round(n) };
}

/** Ce que le journal écrit : la valeur, ou le retour au défaut. */
export function phraseParametre(parametre: ParametreRegle, avant: number | null | undefined, apres: number | null | undefined): string {
  const dire = (v: number | null | undefined) => {
    if (v === null || v === undefined) {
      return parametre === "reportDeficitAnnees"
        ? `valeur par défaut (${REPORT_DEFICIT_DEFAUT} ans)`
        : `valeur par défaut (${SEUIL_TVA_DEFAUT} FCFA)`;
    }
    return parametre === "reportDeficitAnnees" ? `${v} ans` : `${v} FCFA`;
  };
  return `${LIBELLES_PARAMETRE[parametre]} : ${dire(avant)} → ${dire(apres)}`;
}
