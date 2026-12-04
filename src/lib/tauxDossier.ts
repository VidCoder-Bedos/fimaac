// ============================================================================
// FIMAAC — P182 : le cabinet rejoue la règle du dossier, pas la première trouvée
//
// `Financials.tsx` composait UN taux pour tous les dossiers :
//   db.taxRules.find((r) => r.code === "TVA")?.rate ?? 18
// `find` rend la première règle du code — sans régime, sans catégorie, sans
// date. Depuis la P179, le registre porte plusieurs versions d'une même règle :
// la seconde n'était jamais lue, et le cabinet signalait un écart sur des
// déclarations justes. Ici chaque dossier reçoit son taux, et le contrôle dit
// lequel il a utilisé.
// ============================================================================
import { profileOfCompany, resolveTaxRule } from "./taxRegime";
import type { TaxProfile } from "./taxRegime";
import type { TaxRuleRef } from "./types";

/** Le taux retenu faute de toute règle : une hypothèse, jamais une vérité. */
export const TAUX_TVA_HYPOTHESE = 18;

interface TauxDossier {
  taux: number;
  regleId?: string;
  dateEffet?: string;
  verifie: boolean;
  /** Vrai quand le taux ne vient pas d'une règle applicable (repli). */
  indicatif: boolean;
}

/** Le taux de TVA d'**un** dossier : son régime, son exercice, ses bornes. */
export function tauxTvaDuDossier(
  rules: TaxRuleRef[],
  profile: TaxProfile,
  exercise: string,
  dateFin?: string,
): TauxDossier {
  const date = dateFin ?? `${exercise}-12-31`;
  const resolution = resolveTaxRule(rules, "TVA", profile, Number(exercise), date);
  const regle = resolution.rule;
  if (!regle) {
    return { taux: TAUX_TVA_HYPOTHESE, verifie: false, indicatif: true };
  }
  return {
    taux: regle.rate,
    regleId: regle.id,
    dateEffet: regle.effectiveFrom,
    verifie: regle.verified,
    indicatif: resolution.indicativeOnly,
  };
}

/** Le même calcul, depuis une entreprise (régime et catégorie déclarés). */
export function tauxTvaDeEntreprise(
  rules: TaxRuleRef[],
  company: { taxRegime: TaxProfile["regime"]; taxCategory?: string },
  exercise: string,
  dateFin?: string,
): TauxDossier {
  return tauxTvaDuDossier(rules, profileOfCompany(company), exercise, dateFin);
}

/** « 20 % (règle du 2027-01-01, vérifiée) » — ce que le contrôle affiche. */
export function phraseTaux(t: TauxDossier): string {
  const pct = `${t.taux} %`;
  if (!t.regleId) return `${pct} (aucune règle TVA : hypothèse de travail)`;
  const quand = t.dateEffet ? `règle du ${t.dateEffet}` : "règle sans date";
  const etat = t.verifie ? "vérifiée" : "non vérifiée";
  // Une règle retenue faute d'être en vigueur reste un montant indicatif (P172) :
  // le contrôle ne doit pas la présenter comme la règle de l'exercice.
  const nuance = t.indicatif ? " — aucune règle en vigueur, montant indicatif" : "";
  return `${pct} (${quand}, ${etat}${nuance})`;
}
