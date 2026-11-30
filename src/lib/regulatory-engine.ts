// ============================================================================
// FIMAAC — REGULATORY ENGINE v2 (Togo)
// Moteur réglementaire versionné. Aucun taux n'est codé en dur dans les composants.
// Tout passe par getTaxRate(), getSocialRule(), calculateIRPP(), calculateCNSS().
// Source de vérité : regulatoryVersions → taxRulesV2 → socialRules → taxBrackets.
// ============================================================================
import type {
  RegulatoryVersion,  TaxBracket, SocialRule,
   
} from "./types";









// ==================== CALCULS ====================









/**
 * Calcul IRPP progressif par tranches.
 *
 * @param revenuImposable Revenu annuel imposable (après CNSS et abattements)
 * @param brackets Tranches du barème (triées par ordre)
 * @returns { annualImpot, monthlyImpot, details }
 */
export function calculateIRPP(
  revenuImposable: number,
  brackets: TaxBracket[],
): { annualImpot: number; monthlyImpot: number; details: { min: number; max: number | null; rate: number; base: number; impot: number }[] } {
  let impot = 0;
  const details: { min: number; max: number | null; rate: number; base: number; impot: number }[] = [];
  const sorted = [...brackets].sort((a, b) => a.order - b.order);
  for (const bracket of sorted) {
    if (revenuImposable <= bracket.bracketMin) {
      details.push({ min: bracket.bracketMin, max: bracket.bracketMax, rate: bracket.rate, base: 0, impot: 0 });
      continue;
    }
    const plafond = bracket.bracketMax ?? Infinity;
    const baseTranche = Math.min(revenuImposable, plafond) - bracket.bracketMin;
    const impotTranche = Math.round(baseTranche * bracket.rate / 100);
    impot += impotTranche;
    details.push({ min: bracket.bracketMin, max: bracket.bracketMax, rate: bracket.rate, base: baseTranche, impot: impotTranche });
  }
  return {
    annualImpot: impot,
    monthlyImpot: Math.round(impot / 12),
    details,
  };
}

/**
 * Calcul CNSS — cotisations salariale et patronale.
 *
 * @param baseCNSS Base de calcul (salaire brut assujetti)
 * @param rule Règle CNSS active
 * @returns { employee, employer, total, base }
 */
export function calculateCNSS(
  baseCNSS: number,
  rule: SocialRule,
): { employee: number; employer: number; total: number; base: number } {
  const base = rule.ceiling ? Math.min(baseCNSS, rule.ceiling) : baseCNSS;
  const employee = Math.round(base * rule.employeeRate / 100);
  const employer = Math.round(base * rule.employerRate / 100);
  return { employee, employer, total: employee + employer, base };
}





// ==================== OBLIGATIONS ====================





// ==================== DONNÉES DE RÉFÉRENCE ====================

/**
 * Version initiale TOGO_2026_REFERENCE.
 * ATTENTION : Tous les taux sont des VALEURS INDICATIVES paramétrables.
 * Ils DOIVENT être vérifiés contre les textes officiels avant utilisation.
 */
export const TOGO_2026_REFERENCE: RegulatoryVersion = {
  id: "reg-togo-2026",
  country: "TG",
  year: 2026,
  version: "TOGO_2026_REFERENCE",
  effectiveFrom: "2026-01-01",
  effectiveTo: null,
  status: "active",
  officialSource: "Office Togolais des Recettes (OTR) / CNSS — À VÉRIFIER contre textes officiels",
  notes: "Version de référence. Tous les taux sont INDICATIFS et PARAMÉTRABLES. Ne jamais utiliser sans vérification.",
};










