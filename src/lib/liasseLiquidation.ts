/**
 * P44 — La liquidation de l'IS **dans** la liasse.
 *
 * P43 a supprimé la seconde liquidation : `computeLiquidationIS` délègue à
 * `computeIsFiscal`. Mais le classeur exporté n'en montrait toujours rien —
 * l'impôt dû, le reste à payer et le crédit reportable se lisaient ailleurs
 * (déclaration, page Fiscalité), jamais dans les états financiers.
 *
 * Ce module pose la liquidation **en lignes** (une ligne = une cellule du
 * classeur GUDEF, avec sa référence), à partir de la balance :
 *   - chiffre d'affaires = comptes 70,
 *   - résultat comptable = produits − charges (ou celui de la liasse, transmis),
 *   - acomptes = débit du compte 441 (P36),
 *   - crédit antérieur = crédit de la déclaration IS de l'exercice précédent.
 * Aucun calcul fiscal n'est refait ici : tout vient de `computeIsFiscal`.
 */
import type { TaxAdjustment, TaxDeclaration, TaxRuleRef } from "./types";
import { fenetreReportDepuisRegles, optionsFenetre } from "./fenetreDeficit";
import {
  adjustmentsForExercise,
  computeIsFiscal,
  deficitsReportablesAt,
  fiscalBaseFromMoves,
  IS_PARAMS_DEFAUT,
  EMPTY_ADJUSTMENTS,
  type FiscalAdjustments,
  type Mouvement,
} from "./fiscalite";

/** Ligne de balance minimale : ce module ne dépend pas de `liasse.ts`. */
interface LiquidationSourceRow {
  code: string;
  label: string;
  debit: number;
  credit: number;
}

/** Une ligne du classeur : référence de cellule, libellé, montant, origine. */
interface LiquidationLine {
  ref: string;
  label: string;
  amount: number;
  note: string;
  strong?: boolean;
}

interface LiasseLiquidation {
  /** `false` quand aucune balance n'est disponible : rien n'est inventé. */
  available: boolean;
  reason?: string;
  resultatComptable: number;
  /** Base imposable arrondie au millier inférieur. */
  resultatFiscal: number;
  chiffreAffaires: number;
  minimumPerception: number;
  impotCalcule: number;
  impotDu: number;
  acomptes: number;
  creditAnterieur: number;
  /** P46 — déficit reportable ouvert, imputé, restant. */
  deficitsReportables: number;
  deficitImpute: number;
  deficitRestant: number;
  resteAPayer: number;
  creditReporte: number;
  lines: LiquidationLine[];
  totals: { debit: number; credit: number };
}

export interface LiquidationOptions {
  /** Crédit d'impôt reporté de l'exercice précédent (déclaration IS N-1). */
  creditAnterieur?: number;
  /** Réintégrations / déductions saisies sur l'exercice. */
  adjustments?: FiscalAdjustments;
  /** Résultat comptable de la liasse, s'il diffère du calcul de balance. */
  resultatComptable?: number;
  /** P46 — déficits fiscaux encore reportables (déclarations IS antérieures). */
  deficitsReportables?: number;
}

/** Agrège la balance en mouvements par compte (débit/crédit cumulés). */
export function balanceToMoves(rows: LiquidationSourceRow[]): Map<string, Mouvement> {
  const moves = new Map<string, Mouvement>();
  for (const r of rows) {
    const code = String(r.code ?? "").trim();
    if (!code) continue;
    const prev = moves.get(code);
    const debit = Number(r.debit) || 0;
    const credit = Number(r.credit) || 0;
    if (prev) {
      prev.debit += debit;
      prev.credit += credit;
    } else {
      moves.set(code, { debit, credit });
    }
  }
  return moves;
}

export function buildLiasseLiquidation(
  rows: LiquidationSourceRow[],
  opts: LiquidationOptions = {},
): LiasseLiquidation {
  const totalDebit = rows.reduce((s, r) => s + (Number(r.debit) || 0), 0);
  const totalCredit = rows.reduce((s, r) => s + (Number(r.credit) || 0), 0);
  const totals = { debit: totalDebit, credit: totalCredit };

  if (rows.length === 0) {
    return {
      available: false,
      reason:
        "Aucune balance : la liquidation ne peut pas être établie. Importez la balance N (ou saisissez des écritures) avant d'exporter la liasse.",
      resultatComptable: 0,
      resultatFiscal: 0,
      chiffreAffaires: 0,
      minimumPerception: 0,
      impotCalcule: 0,
      impotDu: 0,
      acomptes: 0,
      creditAnterieur: 0,
      deficitsReportables: 0,
      deficitImpute: 0,
      deficitRestant: 0,
      resteAPayer: 0,
      creditReporte: 0,
      lines: [],
      totals,
    };
  }

  const base = fiscalBaseFromMoves(balanceToMoves(rows));
  const adjustments = opts.adjustments ?? EMPTY_ADJUSTMENTS;
  const resultatComptable = opts.resultatComptable ?? base.resultatComptable;
  const creditAnterieur = Math.max(0, Math.round(opts.creditAnterieur || 0));
  const deficitsReportables = Math.max(0, Math.round(opts.deficitsReportables || 0));

  const is = computeIsFiscal(
    resultatComptable,
    { ...base, acomptesImpot: base.acomptesImpot },
    IS_PARAMS_DEFAUT,
    adjustments,
    { creditAnterieur, deficitsReportables },
  );

  const lines: LiquidationLine[] = [
    {
      ref: "CA",
      label: "Chiffre d'affaires (comptes 70)",
      amount: Math.round(base.chiffreAffaires),
      note: "somme des crédits 70 − débits 70",
    },
    {
      ref: "RC",
      label: "Résultat comptable de l'exercice",
      amount: Math.round(resultatComptable),
      note: opts.resultatComptable === undefined ? "produits (7, 8) − charges (6)" : "repris de la liasse (compte de résultat)",
      strong: true,
    },
    {
      ref: "D49",
      label: "Réintégrations",
      amount: Math.round(Math.max(0, adjustments.reintegrations || 0)),
      note: "charges non déductibles saisies",
    },
    {
      ref: "D50",
      label: "Déductions",
      amount: Math.round(Math.max(0, adjustments.deductions || 0)),
      note: "produits non imposables saisis",
    },
    {
      ref: "D52",
      label: "Déficit fiscal reporté, imputé sur l'exercice",
      amount: is.deficitImpute,
      note: `déficits ouverts ${is.deficitsReportables} — imputés à hauteur du bénéfice seulement`,
    },
    {
      ref: "D53",
      label: "Déficit fiscal restant à reporter",
      amount: is.deficitRestant,
      note: "reporté sur les exercices suivants, jamais perdu",
    },
    {
      ref: "D51",
      label: "Résultat fiscal (arrondi au millier inférieur)",
      amount: is.resultatFiscalArrondi,
      note: `base avant arrondi ${Math.round(is.resultatFiscalAvantArrondi)}`,
      strong: true,
    },
    {
      ref: "H12",
      label: "Minimum de perception",
      amount: is.minimumPerception,
      note: `1 % du CA, forfait ${IS_PARAMS_DEFAUT.minimumForfaitaire} sous ${IS_PARAMS_DEFAUT.seuilCA}`,
    },
    {
      ref: "H14",
      label: `IS au taux de ${IS_PARAMS_DEFAUT.taux} %`,
      amount: is.impotCalcule,
      note: "sur résultat positif seulement",
    },
    {
      ref: "H15",
      label: "Impôt dû (le plus élevé des deux)",
      amount: is.impotDu,
      note: "maximum entre IS calculé et minimum de perception",
      strong: true,
    },
    {
      ref: "H18",
      label: "Acomptes versés (compte 441)",
      amount: is.acomptes,
      note: "débit du compte 441 − son crédit",
    },
    {
      ref: "H20",
      label: "Crédit d'impôt de l'exercice précédent",
      amount: is.creditAnterieur,
      note: "déclaration IS N-1, crédit reporté",
    },
    {
      ref: "H29",
      label: "Reste à payer",
      amount: is.resteAPayer,
      note: "impôt dû − acomptes − crédit antérieur (jamais négatif)",
      strong: true,
    },
    {
      ref: "H30",
      label: "Crédit d'impôt reportable",
      amount: is.creditReporte,
      note: "reporté sur l'exercice suivant (jamais négatif)",
      strong: true,
    },
  ];

  return {
    available: true,
    resultatComptable: Math.round(resultatComptable),
    resultatFiscal: is.resultatFiscalArrondi,
    chiffreAffaires: Math.round(base.chiffreAffaires),
    minimumPerception: is.minimumPerception,
    impotCalcule: is.impotCalcule,
    impotDu: is.impotDu,
    acomptes: is.acomptes,
    creditAnterieur: is.creditAnterieur,
    deficitsReportables: is.deficitsReportables,
    deficitImpute: is.deficitImpute,
    deficitRestant: is.deficitRestant,
    resteAPayer: is.resteAPayer,
    creditReporte: is.creditReporte,
    lines,
    totals,
  };
}

/**
 * P53 — ce qu'un dossier apporte à la liquidation : le crédit d'impôt de
 * l'exercice précédent (déclaration IS N-1), les réintégrations / déductions
 * saisies sur l'exercice, et les déficits fiscaux encore reportables.
 *
 * Trois écrans composaient ces trois valeurs chacun de leur côté (page Liasse,
 * contrôles fiscaux, atelier d'états) : la même liasse pouvait sortir avec un
 * crédit ici et sans crédit là. Elles se lisent désormais **ici**.
 */
interface DossierLiquidationContext {
  /** Exercice de la liasse (AAAA). */
  exercise: string;
  /** Déclarations du dossier (tout exercice confondu : le module borne). */
  declarations: TaxDeclaration[];
  /** Retraitements fiscaux du dossier (tout exercice confondu : le module borne). */
  taxAdjustments: TaxAdjustment[];
  /**
   * P180 — règles fiscales du dossier : la fenêtre de report des déficits se lit
   * dans la règle IS en vigueur, ici comme dans la déclaration et les contrôles.
   */
  taxRules?: TaxRuleRef[];
}

export function liquidationOptionsDossier(ctx: DossierLiquidationContext): LiquidationOptions {
  const isDecls = ctx.declarations.filter((d) => d.taxCode === "IS");
  const previous = isDecls.filter((d) => d.periodLabel === `Exercice ${Number(ctx.exercise) - 1}`).at(-1);
  return {
    creditAnterieur: Math.max(0, previous?.creditReporte ?? 0),
    adjustments: adjustmentsForExercise(ctx.taxAdjustments, ctx.exercise),
    deficitsReportables: deficitsReportablesAt(
      isDecls,
      ctx.exercise,
      optionsFenetre(fenetreReportDepuisRegles(ctx.taxRules ?? [], ctx.exercise)),
    ),
  };
}

/** Liquidation d'un dossier : la même composition, plus la balance. */
export function liquidationDossier(
  rows: LiquidationSourceRow[],
  ctx: DossierLiquidationContext & { resultatComptable?: number },
): LiasseLiquidation {
  return buildLiasseLiquidation(rows, { ...liquidationOptionsDossier(ctx), resultatComptable: ctx.resultatComptable });
}
