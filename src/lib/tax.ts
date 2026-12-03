// ============================================================================
// FIMAAC — Adaptateur d'affichage des impôts.
//
// ⚠️ Aucun calcul ne vit ici. Tout est délégué à `lib/fiscalite.ts`, seule
// source de vérité, partagée avec la génération de déclarations. Cette couche ne
// fait que mettre en forme. Le moteur factorisé (`lib/engine`) n'est pas branché :
// il sert d'oracle de contre-vérification dans les tests (voir P26).
// ============================================================================
import type { JournalEntry, TaxRuleRef } from "./types";
import { movementsByAccount } from "./accounting";
import {
  computeIsFiscal,
  computeTvaFiscal,
  fiscalBaseFromMoves,
  IS_PARAMS_DEFAUT,
  EMPTY_ADJUSTMENTS,
  type FiscalAdjustments,
  type IsComputation,
  type TvaComputation,
} from "./fiscalite";

interface TaxResult {
  montant: number;
  base: number;
  rule: TaxRuleRef;
  verified: boolean;
  breakdown: { label: string; amount: number }[];
  warning?: string;
  /** Détail structuré de la TVA, si le calcul portait sur la TVA. */
  tva?: TvaComputation;
  /** Détail structuré de l'IS, si le calcul portait sur l'IS. */
  is?: IsComputation;
}

const AVERTISSEMENT =
  "Taux indicatif et paramétrable. Le barème, le minimum de perception et les abattements doivent être confirmés sur le Code général des impôts (OTR) par un humain autorisé.";

/**
 * TVA du mois.
 * `base` = chiffre d'affaires HT (comptes 70x) — et non plus la TVA collectée.
 * Un crédit de TVA n'est plus présenté comme un montant négatif « à payer » :
 * il devient un crédit à reporter.
 */
function computeTVA(
  entries: JournalEntry[],
  rule: TaxRuleRef,
  opts: { creditAnterieur?: number } = {},
): TaxResult {
  const base = fiscalBaseFromMoves(movementsByAccount(entries));
  const t = computeTvaFiscal(base, { rate: rule.rate, creditAnterieur: opts.creditAnterieur });

  return {
    montant: t.aPayer,
    base: t.baseHT,
    rule,
    verified: rule.verified,
    breakdown: [
      { label: "Chiffre d'affaires HT (comptes 70)", amount: t.baseHT },
      { label: "TVA collectée (compte 443)", amount: t.collectee },
      { label: "TVA déductible (compte 445)", amount: -t.deductible },
      { label: "dont TVA sur immobilisations (4451)", amount: -t.deductibleImmo },
      { label: "Crédit de TVA reporté de la période précédente", amount: -t.creditAnterieur },
      { label: "TVA nette", amount: t.net },
      { label: "TVA à reverser", amount: t.aPayer },
      { label: "Crédit de TVA à reporter", amount: t.creditReporte },
    ],
    warning: rule.verified ? undefined : AVERTISSEMENT,
    tva: t,
  };
}

/**
 * Impôt sur les sociétés.
 * Le minimum de perception s'applique même en cas de perte : sans lui, un
 * dossier déficitaire affichait un IS de 0 alors qu'un impôt reste dû.
 */
export function computeIS(
  entries: JournalEntry[],
  rule: TaxRuleRef,
  adjustments: FiscalAdjustments = EMPTY_ADJUSTMENTS,
  options: { creditAnterieur?: number; deficitsReportables?: number } = {},
): TaxResult {
  const base = fiscalBaseFromMoves(movementsByAccount(entries));
  // P10 : les retraitements fiscaux entrent dans le calcul, jamais après.
  // P36 : les acomptes (441) et le crédit antérieur entrent dans la liquidation.
  const is = computeIsFiscal(base.resultatComptable, base, { ...IS_PARAMS_DEFAUT, taux: rule.rate }, adjustments, options);

  return {
    montant: is.impotDu,
    base: Math.max(0, is.resultatFiscalArrondi),
    rule,
    verified: rule.verified,
    breakdown: [
      { label: "Produits (classes 7 et 8)", amount: base.produits },
      { label: "Charges (classes 6 et 8)", amount: -base.charges },
      { label: "Résultat comptable", amount: base.resultatComptable },
      { label: "Réintégrations fiscales", amount: is.reintegrations },
      { label: "Déductions fiscales", amount: -is.deductions },
      { label: IS_LABEL_DEFICIT_IMPUTE, amount: -is.deficitImpute },
      { label: "Résultat fiscal avant arrondi", amount: is.resultatFiscalAvantArrondi },
      { label: "Résultat fiscal arrondi au millier inférieur", amount: is.resultatFiscalArrondi },
      { label: `IS au taux de ${rule.rate} % (résultat positif seulement)`, amount: is.impotCalcule },
      { label: "Minimum de perception (assis sur le chiffre d'affaires)", amount: is.minimumPerception },
      { label: IS_LABEL_IMPOT_DU, amount: is.impotDu },
      { label: "Acomptes versés (compte 441)", amount: -is.acomptes },
      { label: "Crédit d'impôt reporté de l'exercice précédent", amount: -is.creditAnterieur },
      { label: IS_LABEL_RESTE, amount: is.resteAPayer },
      { label: IS_LABEL_CREDIT, amount: is.creditReporte },
      { label: IS_LABEL_DEFICIT_RESTANT, amount: is.deficitRestant },
    ],
    warning: rule.verified ? undefined : AVERTISSEMENT,
    is,
  };
}

/** Libellés stables du breakdown IS — réutilisés pour relire un crédit reporté. */
const IS_LABEL_IMPOT_DU = "Impôt dû (le plus élevé des deux)";
const IS_LABEL_RESTE = "Reste à payer";
export const IS_LABEL_CREDIT = "Crédit d'impôt reportable sur l'exercice suivant";
/** P46 — lignes stables du déficit reportable. */
const IS_LABEL_DEFICIT_IMPUTE = "Déficit fiscal reporté imputé sur l'exercice";
const IS_LABEL_DEFICIT_RESTANT = "Déficit fiscal restant à reporter";

export function computeTax(
  taxCode: string,
  entries: JournalEntry[],
  rules: TaxRuleRef[],
  opts: {
    creditAnterieur?: number;
    adjustments?: FiscalAdjustments;
    deficitsReportables?: number;
    /**
     * P154 — la règle **annoncée** au dossier (portée du régime, catégorie et
     * version applicables, cf. `resolveTaxRule`). Sans elle, le moteur reprenait
     * la première règle du tableau : l'écran pouvait annoncer « règle propre à
     * la catégorie PME » et calculer au taux générique.
     */
    rule?: TaxRuleRef;
  } = {},
): TaxResult | null {
  const rule = opts.rule ?? rules.find((r) => r.code === taxCode);
  if (!rule) return null;
  if (taxCode === "TVA") return computeTVA(entries, rule, { creditAnterieur: opts.creditAnterieur });
  if (taxCode === "IS") {
    return computeIS(entries, rule, opts.adjustments ?? EMPTY_ADJUSTMENTS, {
      creditAnterieur: opts.creditAnterieur,
      deficitsReportables: opts.deficitsReportables,
    });
  }
  return {
    montant: 0,
    base: 0,
    rule,
    verified: rule.verified,
    breakdown: [{ label: rule.name, amount: 0 }],
    warning: "Règle non encore paramétrée. À configurer dans le Regulatory Engine.",
  };
}
