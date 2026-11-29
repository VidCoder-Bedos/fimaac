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
import type { JournalEntry, TaxDeclaration } from "./types";
import { movementsByAccount } from "./accounting";
import { computeTvaFiscal, deficitsReportablesAt, fiscalBaseFromMoves } from "./fiscalite";
import { entriesForMonth, entriesForQuarter, quarterOf } from "./periods";
import type { TvaPeriodicite } from "./actions";

export type FiscalCheckStatus = "ok" | "info" | "warning" | "critical";

export interface FiscalCheck {
  id: string;
  label: string;
  expected: number;
  actual: number;
  diff: number;
  status: FiscalCheckStatus;
  detail: string;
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
  checks.push(
    check(
      "tva-somme",
      "TVA déclarée sur l'exercice = TVA recalculée",
      recalcul.aPayer,
      declared,
      1,
      declaredOfYear.length === 0
        ? "Aucune déclaration TVA sur l'exercice : rien à comparer."
        : `${declaredOfYear.length} déclaration(s) TVA totalisent ${declared} FCFA ; le recalcul des écritures donne ${recalcul.aPayer} FCFA.`,
    ),
  );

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
    status: missing.length === 0 ? "ok" : "warning",
    detail: missing.length === 0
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
  if (input.liasseIs) {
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

  return checks;
}

export interface FiscalCoherenceSummary {
  checks: FiscalCheck[];
  ok: number;
  warnings: number;
  criticals: number;
  status: FiscalCheckStatus;
}

export function summarizeFiscalChecks(checks: FiscalCheck[]): FiscalCoherenceSummary {
  const warnings = checks.filter((c) => c.status === "warning").length;
  const criticals = checks.filter((c) => c.status === "critical").length;
  return {
    checks,
    ok: checks.filter((c) => c.status === "ok").length,
    warnings,
    criticals,
    status: criticals > 0 ? "critical" : warnings > 0 ? "warning" : "ok",
  };
}
