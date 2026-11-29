/**
 * P50 — Contrôles de cohérence **fiscale** : les déclarations contre les calculs.
 *
 * Les contrôles croisés existants (`crossCheck.ts`) comparent la comptabilité à
 * la paie, à la TVA et aux états financiers. Aucun ne vérifiait que les
 * **déclarations déposées** disent la même chose que les moteurs : une
 * déclaration générée deux fois, un mois oublié, un crédit non transmis ou un
 * déficit perdu passaient inaperçus.
 *
 * Ce module ne calcule aucun impôt nouveau : il relit les déclarations, les
 * recompose avec les mêmes fonctions que la production (`computeTvaFiscal`,
 * `deficitsReportablesAt`) et **nomme** chaque écart.
 */
import type { Account, FiscalCheckDecision, JournalEntry, TaxAdjustment, TaxDeclaration } from "./types";
import { movementsByAccount } from "./accounting";
import { adjustmentsForExercise, computeTvaFiscal, deficitsReportablesAt, fiscalBaseFromMoves } from "./fiscalite";
import { trialBalance } from "./accounting";
import { buildLiasseLiquidation } from "./liasseLiquidation";
import { entriesForMonth, entriesForQuarter, quarterOf } from "./periods";
import type { TvaPeriodicite } from "./actions";

export type FiscalCheckStatus = "ok" | "info" | "warning" | "critical";

export interface FiscalCheckDecisionView {
  status: "justifie" | "corrige";
  note: string;
  updatedAt: string;
  /** P52 — « corrigé » alors que l'écart est toujours là : la décision est à revoir. */
  stale: boolean;
}

export interface FiscalCheck {
  id: string;
  label: string;
  expected: number;
  actual: number;
  diff: number;
  status: FiscalCheckStatus;
  detail: string;
  /** P52 — décision humaine : justifié ou corrigé, motivée et datée. */
  decision?: FiscalCheckDecisionView;
}

export interface FiscalCoherenceInput {
  /** Déclarations du dossier (TVA et IS), toutes périodes confondues. */
  declarations: TaxDeclaration[];
  /** Écritures du dossier, déjà bornées à l'exercice contrôlé. */
  entries: JournalEntry[];
  /** Année civile contrôlée. */
  year: number;
  /** Périodicité TVA déclarée par le dossier. */
  tvaPeriodicite?: TvaPeriodicite;
  /** Taux de TVA appliqué pour recalculer l'année. */
  tvaRate: number;
  /** Liquidation IS de la liasse, quand elle est connue (P44). */
  liasseIs?: { impotDu: number; resultatFiscal: number; creditReporte: number } | null;
  /** P52 — décisions déjà prises sur les contrôles de cet exercice. */
  decisions?: FiscalCheckDecision[];
}

const MONTH_LABELS = [
  "janvier", "février", "mars", "avril", "mai", "juin",
  "juillet", "août", "septembre", "octobre", "novembre", "décembre",
];

/** Mois (0-11) couverts par un libellé de déclaration TVA, ou null si illisible. */
export function monthsOfTvaLabel(label: string): number[] | null {
  const trimmed = label.trim();
  const quarter = /^T([1-4])\s*(\d{4})$/.exec(trimmed);
  if (quarter) {
    const q = Number(quarter[1]);
    return [(q - 1) * 3, (q - 1) * 3 + 1, (q - 1) * 3 + 2];
  }
  const month = /^([a-zéûôîà]+)\s+(\d{4})$/i.exec(trimmed.normalize("NFC"));
  if (month) {
    const index = MONTH_LABELS.indexOf(month[1].toLowerCase().normalize("NFC"));
    if (index >= 0) return [index];
  }
  return null;
}

/** Année d'un libellé de déclaration TVA, ou null. */
export function yearOfTvaLabel(label: string): number | null {
  const m = /(\d{4})\s*$/.exec(label.trim());
  return m ? Number(m[1]) : null;
}

function check(
  id: string,
  label: string,
  expected: number,
  actual: number,
  tolerance: number,
  detail: string,
  severity: "warning" | "critical" = "critical",
): FiscalCheck {
  const diff = Math.round(actual - expected);
  return {
    id,
    label,
    expected: Math.round(expected),
    actual: Math.round(actual),
    diff,
    status: Math.abs(diff) <= tolerance ? "ok" : severity,
    detail,
  };
}

/**
 * Contrôles fiscaux d'un exercice :
 * 1. sommes déclarées en TVA = TVA recalculée sur l'année ;
 * 2. aucun mois déclaré deux fois (bascule de périodicité, double dépôt) ;
 * 3. aucun mois avec écritures laissé sans déclaration ;
 * 4. crédit IS : déclaration N = crédit reporté par N-1 ;
 * 5. déficit reportable : champ stocké = chaînage recalculé ;
 * 6. déclaration IS = liquidation de la liasse (quand elle est fournie).
 */
export function runFiscalChecks(input: FiscalCoherenceInput): FiscalCheck[] {
  const checks: FiscalCheck[] = [];
  const tva = input.declarations.filter((d) => d.taxCode === "TVA");
  const is = input.declarations.filter((d) => d.taxCode === "IS");

  // ---- 1. TVA déclarée vs TVA recalculée sur l'année ----
  const base = fiscalBaseFromMoves(movementsByAccount(input.entries));
  const recalcul = computeTvaFiscal(base, { rate: input.tvaRate });
  const declaredOfYear = tva.filter((d) => yearOfTvaLabel(d.periodLabel) === input.year);
  const declared = declaredOfYear.reduce((s, d) => s + d.amount, 0);
  const tvaSomme = check(
    "tva-somme",
    "TVA déclarée sur l'exercice = TVA recalculée",
    recalcul.aPayer,
    declared,
    1,
    declaredOfYear.length === 0
      ? "Aucune déclaration TVA sur l'exercice : rien à comparer — l'absence de dépôt n'est pas un écart."
      : `${declaredOfYear.length} déclaration(s) TVA totalisent ${declared} FCFA ; le recalcul des écritures donne ${recalcul.aPayer} FCFA.`,
  );
  // P51 — ne pas avoir encore déposé n'est pas une incohérence : on informe.
  if (declaredOfYear.length === 0) tvaSomme.status = "info";
  checks.push(tvaSomme);

  // ---- 2. Aucun mois déclaré deux fois ----
  const coverage = new Map<number, string[]>();
  for (const decl of declaredOfYear) {
    const months = monthsOfTvaLabel(decl.periodLabel);
    if (!months) continue;
    for (const m of months) coverage.set(m, [...(coverage.get(m) ?? []), decl.periodLabel]);
  }
  const doubled = [...coverage.entries()].filter(([, labels]) => labels.length > 1);
  checks.push(
    check(
      "tva-doublon",
      "Aucun mois déclaré deux fois",
      0,
      doubled.length,
      0,
      doubled.length === 0
        ? "Chaque mois de l'exercice est couvert par une seule déclaration."
        : `Mois déclarés deux fois : ${doubled.map(([m, labels]) => `${MONTH_LABELS[m]} (${labels.join(" + ")})`).join(" ; ")}.`,
    ),
  );

  // ---- 3. Aucun mois avec écritures laissé sans déclaration ----
  const periodicite = input.tvaPeriodicite ?? "mensuelle";
  const monthsWithEntries = MONTH_LABELS
    .map((_, m) => m)
    .filter((m) => (periodicite === "trimestrielle"
      ? entriesForQuarter(input.entries, input.year, quarterOf(m)).length > 0
      : entriesForMonth(input.entries, input.year, m).length > 0));
  const missing = monthsWithEntries.filter((m) => !coverage.has(m));
  checks.push({
    id: "tva-manquant",
    label: "Aucun mois avec écritures sans déclaration",
    expected: monthsWithEntries.length,
    actual: coverage.size,
    diff: coverage.size - monthsWithEntries.length,
    // P51 — sans aucune déclaration, la couverture n'est pas « en écart ».
    status: declaredOfYear.length === 0 ? "info" : missing.length === 0 ? "ok" : "warning",
    detail: declaredOfYear.length === 0
      ? "Aucune déclaration TVA sur l'exercice : la couverture sera contrôlée dès le premier dépôt."
      : missing.length === 0
        ? `Les ${monthsWithEntries.length} mois porteurs d'écritures sont déclarés.`
        : `Mois avec écritures et sans déclaration : ${missing.map((m) => MONTH_LABELS[m]).join(", ")}.`,
  });

  // ---- 4. Chaîne du crédit d'IS ----
  const isOfYear = is.filter((d) => d.periodLabel === `Exercice ${input.year}`).at(-1);
  const isPrev = is.filter((d) => d.periodLabel === `Exercice ${input.year - 1}`).at(-1);
  const creditPrev = isPrev ? Math.max(0, isPrev.creditReporte ?? 0) : 0;
  checks.push(
    check(
      "is-chaine-credit",
      "Crédit d'IS imputé = crédit reporté par l'exercice précédent",
      creditPrev,
      Math.max(0, isOfYear?.creditAnterieur ?? 0),
      0,
      isOfYear
        ? (isPrev
          ? `Déclaration ${input.year - 1} : ${creditPrev} reportés ; déclaration ${input.year} : ${isOfYear.creditAnterieur ?? 0} imputés.`
          : `Aucune déclaration ${input.year - 1} : aucun crédit ne peut être imputé.`)
        : `Aucune déclaration IS ${input.year} : rien à comparer.`,
    ),
  );

  // ---- 5. Déficit reportable : champ stocké vs chaînage recalculé ----
  const recalculDeficit = deficitsReportablesAt(is, String(input.year));
  const stocke = Math.max(0, isOfYear?.deficitsReportables ?? 0);
  checks.push(
    check(
      "deficit-chaine",
      "Déficit encore reportable = chaînage recalculé",
      recalculDeficit,
      stocke,
      0,
      isOfYear
        ? `Chaînage sur les déclarations : ${recalculDeficit} ; montant porté par la déclaration ${input.year} : ${stocke}.`
        : `Aucune déclaration IS ${input.year} : rien à comparer.`,
      "warning",
    ),
  );

  // ---- 6. Déclaration IS vs liquidation de la liasse ----
  // P51 — sans déclaration IS, il n'y a rien à rapprocher : on le dit, on ne
  // fabrique pas trois écarts contre une liasse que personne n'a déposée.
  if (input.liasseIs && !isOfYear) {
    checks.push({
      id: "is-liasse",
      label: "Déclaration IS rapprochée de la liasse",
      expected: 0,
      actual: 0,
      diff: 0,
      status: "info",
      detail: `Aucune déclaration IS ${input.year} : la liasse (impôt dû ${input.liasseIs.impotDu} FCFA) ne peut pas être rapprochée.`,
    });
  }
  if (input.liasseIs && isOfYear) {
    const liasse = input.liasseIs;
    checks.push(
      check(
        "is-liasse-impot",
        "Impôt dû : déclaration IS = liquidation de la liasse",
        liasse.impotDu,
        Math.max(0, isOfYear ? isOfYear.breakdown.find((b) => b.label === "Impôt dû (le plus élevé des deux)")?.amount ?? 0 : 0),
        0,
        isOfYear
          ? `Liasse : ${liasse.impotDu} FCFA d'impôt dû ; déclaration : ${isOfYear.breakdown.find((b) => b.label === "Impôt dû (le plus élevé des deux)")?.amount ?? 0} FCFA.`
          : "Aucune déclaration IS : la liasse ne peut pas être rapprochée.",
      ),
    );
    checks.push(
      check(
        "is-liasse-credit",
        "Crédit reportable : déclaration IS = liasse",
        liasse.creditReporte,
        Math.max(0, isOfYear?.creditReporte ?? 0),
        0,
        `Liasse : ${liasse.creditReporte} FCFA reportables ; déclaration : ${isOfYear?.creditReporte ?? 0} FCFA.`,
      ),
    );
    checks.push(
      check(
        "is-liasse-base",
        "Base imposable : déclaration IS = liasse",
        Math.max(0, liasse.resultatFiscal),
        Math.max(0, isOfYear?.base ?? 0),
        0,
        `Liasse : ${Math.max(0, liasse.resultatFiscal)} FCFA de base ; déclaration : ${Math.max(0, isOfYear?.base ?? 0)} FCFA.`,
      ),
    );
  }

  return applyDecisions(checks, input.decisions ?? []);
}

/**
 * P52 — une décision ne modifie **jamais** le montant constaté : elle s'ajoute
 * au contrôle. Un écart justifié reste visible, avec sa raison et sa date.
 */
export function applyDecisions(checks: FiscalCheck[], decisions: FiscalCheckDecision[]): FiscalCheck[] {
  if (decisions.length === 0) return checks;
  const byCheck = new Map<string, FiscalCheckDecision>();
  for (const d of decisions) byCheck.set(d.checkId, d); // la dernière décision gagne
  return checks.map((c) => {
    const d = byCheck.get(c.id);
    if (!d) return c;
    const stale = d.status === "corrige" && c.status !== "ok";
    return { ...c, decision: { status: d.status, note: d.note, updatedAt: d.updatedAt, stale } };
  });
}

/**
 * P52 — une décision n'éteint un écart que si elle tient encore :
 * « justifié » l'assume, « corrigé » ne vaut que si l'écart a effectivement disparu.
 */
export function isCheckResolved(c: FiscalCheck): boolean {
  return !!c.decision && (c.decision.status === "justifie" || !c.decision.stale);
}

export interface FiscalCoherenceSummary {
  checks: FiscalCheck[];
  ok: number;
  /** P51 — constats informatifs : rien à comparer, ce n'est pas un écart. */
  infos: number;
  warnings: number;
  criticals: number;
  /** P52 — contrôles traités (justifiés ou corrigés) : comptés à part. */
  traites: number;
  status: FiscalCheckStatus;
}

export function summarizeFiscalChecks(checks: FiscalCheck[]): FiscalCoherenceSummary {
  // P52 — un écart traité ne bloque plus la synthèse, mais il reste affiché.
  const restants = checks.filter((c) => !isCheckResolved(c));
  const warnings = restants.filter((c) => c.status === "warning").length;
  const criticals = restants.filter((c) => c.status === "critical").length;
  return {
    checks,
    ok: checks.filter((c) => c.status === "ok").length,
    infos: checks.filter((c) => c.status === "info").length,
    warnings,
    criticals,
    traites: checks.filter((c) => isCheckResolved(c)).length,
    status: criticals > 0 ? "critical" : warnings > 0 ? "warning" : "ok",
  };
}

/** P51 — tout ce qu'un dossier apporte pour être contrôlé. */
export interface DossierFiscalInput {
  company: { id: string; name: string; tvaPeriodicity?: "mensuelle" | "trimestrielle" };
  /** Toutes les écritures du dossier (le module borne l'exercice lui-même). */
  entries: JournalEntry[];
  accounts: Account[];
  declarations: TaxDeclaration[];
  taxAdjustments: TaxAdjustment[];
  /** Taux de TVA de la règle applicable. */
  tvaRate: number;
  /** Exercice contrôlé (AAAA). */
  exercise: string;
  /** P52 — décisions déjà prises sur cet exercice. */
  decisions?: FiscalCheckDecision[];
}

/**
 * P51 — contrôles fiscaux d'un dossier, calculés **une seule fois**.
 *
 * L'écran du dossier et la vue cabinet appellent cette fonction : sans elle,
 * deux écrans auraient fini par contrôler deux choses différentes. La
 * liquidation de la liasse est recomposée depuis la balance, comme sur la page
 * Liasse (P44), et le crédit/déficit antérieur relus dans les déclarations.
 */
export function fiscalChecksPourDossier(input: DossierFiscalInput): FiscalCoherenceSummary {
  const year = input.exercise;
  const yearEntries = input.entries.filter((e) => String(e.date ?? "").startsWith(year));
  const etat = adjustmentsForExercise(input.taxAdjustments, year);
  const isDecls = input.declarations.filter((d) => d.taxCode === "IS");
  const deficits = deficitsReportablesAt(isDecls, year);
  const previous = isDecls.filter((d) => d.periodLabel === `Exercice ${Number(year) - 1}`).at(-1);
  const creditAnterieur = Math.max(0, previous?.creditReporte ?? 0);

  const liquidation = buildLiasseLiquidation(
    trialBalance(yearEntries, input.accounts).map((r) => ({ code: r.code, label: r.label, debit: r.debit, credit: r.credit })),
    { creditAnterieur, adjustments: etat, deficitsReportables: deficits },
  );

  const checks = runFiscalChecks({
    declarations: input.declarations,
    entries: yearEntries,
    year: Number(year),
    tvaPeriodicite: input.company.tvaPeriodicity ?? "mensuelle",
    tvaRate: input.tvaRate,
    liasseIs: liquidation.available
      ? { impotDu: liquidation.impotDu, resultatFiscal: liquidation.resultatFiscal, creditReporte: liquidation.creditReporte }
      : null,
    decisions: input.decisions ?? [],
  });
  return summarizeFiscalChecks(checks);
}

export interface DossierControle {
  companyId: string;
  companyName: string;
  summary: FiscalCoherenceSummary;
  /** Les contrôles qui méritent une phrase à l'écran. */
  points: FiscalCheck[];
}

/**
 * P51 — vue cabinet : un contrôle par dossier, les plus graves d'abord.
 * Un dossier sans aucune déclaration ressort « information », pas « critique ».
 */
export function runCabinetFiscalChecks(dossiers: DossierFiscalInput[]): DossierControle[] {
  const rang: Record<FiscalCheckStatus, number> = { critical: 0, warning: 1, info: 2, ok: 3 };
  return dossiers
    .map((d) => {
      const summary = fiscalChecksPourDossier(d);
      return {
        companyId: d.company.id,
        companyName: d.company.name,
        summary,
        points: summary.checks.filter((c) => !isCheckResolved(c) && (c.status === "critical" || c.status === "warning")),
      };
    })
    .sort((a, b) => rang[a.summary.status] - rang[b.summary.status] || b.summary.criticals - a.summary.criticals || a.companyName.localeCompare(b.companyName));
}
