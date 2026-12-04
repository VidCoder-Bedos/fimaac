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
import type { Account, FiscalCheckDecision, JournalEntry, TaxAdjustment, TaxDeclaration, TaxRuleRef } from "./types";
import { movementsByAccount } from "./accounting";
import { analyserDeficitsReportables, computeTvaFiscal, deficitsReportablesAt, fiscalBaseFromMoves } from "./fiscalite";
import { expliquerEcartDeficit, fenetreReportDepuisRegles, optionsFenetre, phraseFenetre } from "./fenetreDeficit";
import { ventilateVat } from "./tvaVentilation";
import { trialBalance } from "./accounting";
import { liquidationDossier } from "./liasseLiquidation";
import { entriesDeExercice, entriesForExercise } from "./periods";
import type { TvaPeriodicite } from "./actions";

type FiscalCheckStatus = "ok" | "info" | "warning" | "critical";

interface FiscalCheckDecisionView {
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

interface FiscalCoherenceInput {
  /** Déclarations du dossier (TVA et IS), toutes périodes confondues. */
  declarations: TaxDeclaration[];
  /** Écritures du dossier, déjà bornées à l'exercice contrôlé. */
  entries: JournalEntry[];
  /** Année de rattachement de l'exercice contrôlé (année de début). */
  year: number;
  /**
   * P58 — dates réelles de l'exercice. Quand il est décalé (1er juillet →
   * 30 juin), les mois de TVA se lisent sur ces bornes, pas sur l'année civile.
   */
  bornes?: { startDate: string; endDate: string };
  /** Périodicité TVA déclarée par le dossier. */
  tvaPeriodicite?: TvaPeriodicite;
  /** Taux de TVA appliqué pour recalculer l'année. */
  tvaRate: number;
  /**
   * P182 — d'où vient ce taux : « 20 % (règle du 2027-01-01, vérifiée) ».
   * Un écart de TVA doit dire avec quel taux il a été calculé.
   */
  tvaRateLibelle?: string;
  /** Liquidation IS de la liasse, quand elle est connue (P44). */
  liasseIs?: { impotDu: number; resultatFiscal: number; creditReporte: number } | null;
  /** P52 — décisions déjà prises sur les contrôles de cet exercice. */
  decisions?: FiscalCheckDecision[];
  /** P180 — règles fiscales : la fenêtre de report des déficits s'y lit. */
  taxRules?: TaxRuleRef[];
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

/** Clef « AAAA-MM » d'un mois (0-indexé). */
const monthKey = (year: number, month: number) => `${year}-${String(month + 1).padStart(2, "0")}`;

/**
 * P58 — les mois d'un exercice, en clefs « AAAA-MM ».
 * Calendaire : les douze mois de l'année. Décalé : les douze mois des bornes.
 */
export function exerciseMonths(year: number, bornes?: { startDate: string; endDate: string }): { key: string; year: number; month: number }[] {
  const debut = bornes ? bornes.startDate : `${year}-01-01`;
  const fin = bornes ? bornes.endDate : `${year}-12-31`;
  const [y0, m0] = debut.split("-").map(Number);
  const [y1, m1] = fin.split("-").map(Number);
  const months: { key: string; year: number; month: number }[] = [];
  let y = y0;
  let m = m0 - 1;
  while (y < y1 || (y === y1 && m <= m1 - 1)) {
    months.push({ key: monthKey(y, m), year: y, month: m });
    m += 1;
    if (m === 12) { m = 0; y += 1; }
  }
  return months;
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

  // ---- 1. TVA déclarée vs TVA recalculée sur l'exercice ----
  // P58 — les mois se lisent sur les **bornes** de l'exercice : un exercice
  // décalé (1er juillet → 30 juin) ne se contrôle plus sur l'année civile, qui
  // ne contient que la moitié de ses déclarations.
  const moisExercice = exerciseMonths(input.year, input.bornes);
  const moisSet = new Set(moisExercice.map((m) => m.key));
  const labelMois = (clef: string) => {
    const [y, m] = clef.split("-").map(Number);
    return moisExercice.length === 12 && moisExercice[0].year === moisExercice[11].year
      ? MONTH_LABELS[m - 1]
      : `${MONTH_LABELS[m - 1]} ${y}`;
  };
  /** Mois de l'exercice couverts par chaque déclaration TVA. */
  const moisDeclares = new Map<string, string[]>();
  const declaredOfYear: TaxDeclaration[] = [];
  for (const decl of tva) {
    const months = monthsOfTvaLabel(decl.periodLabel);
    const year = yearOfTvaLabel(decl.periodLabel);
    if (months === null || year === null) continue;
    const clefs = months.map((m) => monthKey(year, m)).filter((k) => moisSet.has(k));
    if (clefs.length === 0) continue;
    declaredOfYear.push(decl);
    for (const k of clefs) moisDeclares.set(k, [...(moisDeclares.get(k) ?? []), decl.periodLabel]);
  }
  const base = fiscalBaseFromMoves(movementsByAccount(input.entries));
  const recalcul = computeTvaFiscal(base, { rate: input.tvaRate });
  const declared = declaredOfYear.reduce((s, d) => s + d.amount, 0);
  const tvaSomme = check(
    "tva-somme",
    "TVA déclarée sur l'exercice = TVA recalculée",
    recalcul.aPayer,
    declared,
    1,
    declaredOfYear.length === 0
      ? "Aucune déclaration TVA sur l'exercice : rien à comparer — l'absence de dépôt n'est pas un écart."
      : `${declaredOfYear.length} déclaration(s) TVA totalisent ${declared} FCFA ; le recalcul des écritures donne ${recalcul.aPayer} FCFA avec un taux de ${input.tvaRateLibelle ?? `${input.tvaRate} %`}.`,
  );
  // P51 — ne pas avoir encore déposé n'est pas une incohérence : on informe.
  if (declaredOfYear.length === 0) tvaSomme.status = "info";
  checks.push(tvaSomme);

  // ---- 1bis. La ventilation par taux déclarée = celle des écritures ----
  // P59 — la TVA peut être juste en montant et fausse en base : une facture à
  // 9 % déclarée à 18 % laisse le total intact et la déclaration inexploitable.
  // Les bases attendues sont celles des **périodes déclarées** : comparer une
  // déclaration mensuelle à la ventilation de douze mois serait un faux écart.
  if (declaredOfYear.length === 0) {
    checks.push({
      id: "tva-ventilation",
      label: "Ventilation par taux déclarée = ventilation des écritures",
      expected: 0,
      actual: 0,
      diff: 0,
      status: "info",
      detail: "Aucune déclaration TVA sur l'exercice : rien à rapprocher — l'absence de dépôt n'est pas un écart.",
    });
  } else {
    const DECLARED_BAND = "Base HT ";
    const declarees = new Map<string, number>();
    for (const decl of declaredOfYear) {
      for (const b of decl.breakdown) {
        if (!b.label.startsWith(DECLARED_BAND)) continue;
        const label = b.label.slice(DECLARED_BAND.length);
        declarees.set(label, (declarees.get(label) ?? 0) + b.amount);
      }
    }
    const entriesDeclarees = input.entries.filter((e) => moisDeclares.has(String(e.date ?? "").slice(0, 7)));
    const ventilation = ventilateVat(entriesDeclarees, [], {
      rates: [...new Set([input.tvaRate, 18, 9])].sort((a, b) => b - a),
    });
    const attendues = new Map(ventilation.bands.map((b) => [b.label, b.base]));
    const labels = [...new Set([...attendues.keys(), ...declarees.keys()])];
    const ecarts = labels.map((label) => ({
      label,
      declaree: Math.round(declarees.get(label) ?? 0),
      attendue: Math.round(attendues.get(label) ?? 0),
    })).map((e) => ({ ...e, diff: e.declaree - e.attendue }))
      .filter((e) => e.declaree !== 0 || e.attendue !== 0);
    const totalAttendu = ecarts.reduce((s, e) => s + e.attendue, 0);
    const totalDeclare = ecarts.reduce((s, e) => s + e.declaree, 0);
    const faux = ecarts.filter((e) => Math.abs(e.diff) > 1);
    checks.push({
      id: "tva-ventilation",
      label: "Ventilation par taux déclarée = ventilation des écritures",
      expected: totalAttendu,
      actual: totalDeclare,
      diff: totalDeclare - totalAttendu,
      status: declarees.size === 0 ? "info" : faux.length === 0 ? "ok" : "critical",
      detail: declarees.size === 0
        ? "La déclaration ne détaille pas sa ventilation par taux : rien à rapprocher — ce n'est pas un écart."
        : faux.length === 0
          ? `Les ${ecarts.length} tranche(s) déclarées correspondent aux bases ventilées (${totalAttendu} FCFA).`
          : `Tranches fausses : ${faux.map((e) => `${e.label} déclaré ${e.declaree} / ventilé ${e.attendue} (${e.diff > 0 ? "+" : ""}${e.diff})`).join(" ; ")}. Le total reste ${totalDeclare} FCFA : la TVA peut être juste et la base fausse.`,
    });
  }

  // ---- 2. Aucun mois déclaré deux fois ----
  const doubled = [...moisDeclares.entries()].filter(([, labels]) => labels.length > 1);
  checks.push(
    check(
      "tva-doublon",
      "Aucun mois déclaré deux fois",
      0,
      doubled.length,
      0,
      doubled.length === 0
        ? "Chaque mois de l'exercice est couvert par une seule déclaration."
        : `Mois déclarés deux fois : ${doubled.map(([k, labels]) => `${labelMois(k)} (${labels.join(" + ")})`).join(" ; ")}.`,
    ),
  );

  // ---- 3. Aucun mois avec écritures laissé sans déclaration ----
  const moisAvecEcritures = moisExercice
    .filter((m) => input.entries.some((e) => String(e.date ?? "").slice(0, 7) === m.key))
    .map((m) => m.key);
  const missing = moisAvecEcritures.filter((k) => !moisDeclares.has(k));
  checks.push({
    id: "tva-manquant",
    label: "Aucun mois avec écritures sans déclaration",
    expected: moisAvecEcritures.length,
    actual: [...moisDeclares.keys()].filter((k) => moisSet.has(k)).length,
    diff: [...moisDeclares.keys()].filter((k) => moisSet.has(k)).length - moisAvecEcritures.length,
    // P51 — sans aucune déclaration, la couverture n'est pas « en écart ».
    status: declaredOfYear.length === 0 ? "info" : missing.length === 0 ? "ok" : "warning",
    detail: declaredOfYear.length === 0
      ? "Aucune déclaration TVA sur l'exercice : la couverture sera contrôlée dès le premier dépôt."
      : missing.length === 0
        ? `Les ${moisAvecEcritures.length} mois porteurs d'écritures sont déclarés.`
        : `Mois avec écritures et sans déclaration : ${missing.map(labelMois).join(", ")}.`,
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
  // P180 — la même fenêtre que la déclaration d'IS, celle de la règle en vigueur.
  const fenetre = fenetreReportDepuisRegles(input.taxRules ?? [], String(input.year));
  const recalculDeficit = deficitsReportablesAt(is, String(input.year), optionsFenetre(fenetre));
  const stocke = Math.max(0, isOfYear?.deficitsReportables ?? 0);
  // P181 — un écart de déficit n'est pas forcément une erreur : il peut venir
  // d'un changement de fenêtre. Le contrôle dit lequel, et comment le résoudre.
  const ecartDeficit = stocke === recalculDeficit ? null : expliquerEcartDeficit(stocke, recalculDeficit, fenetre, String(input.year));
  checks.push(
    check(
      "deficit-chaine",
      "Déficit encore reportable = chaînage recalculé",
      recalculDeficit,
      stocke,
      0,
      isOfYear
        ? `Chaînage sur les déclarations : ${recalculDeficit} ; montant porté par la déclaration ${input.year} : ${stocke}.${ecartDeficit ? ` ${ecartDeficit.phrase}` : ""}`
        : `Aucune déclaration IS ${input.year} : rien à comparer.`,
      // Un écart que la fenêtre explique reste un avertissement — la déclaration
      // porte un montant que la règle actuelle ne permet plus ; un déficit non
      // transporté, lui, est une anomalie franche.
      ecartDeficit?.attendu ? "warning" : "critical",
    ),
  );

  // ---- 5 bis. Déficits expirés : la perte doit être dite, pas seulement subie ----
  // P63 — un déficit dont la fenêtre de report est close ne réduit plus rien ;
  // l'ignorer en silence donnerait un impôt juste sans que personne ne sache
  // qu'un montant a été perdu en route.
  const deficits = analyserDeficitsReportables(is, String(input.year), optionsFenetre(fenetre));
  if (deficits.expire > 0) {
    const perimes = deficits.detail.filter((d) => d.expire);
    checks.push({
      id: "deficit-expire",
      label: "Déficits fiscaux expirés",
      expected: deficits.expire,
      actual: 0,
      diff: deficits.expire,
      status: "info",
      detail: `${deficits.expire} FCFA de déficit ne sont plus imputables (${phraseFenetre(fenetre)}) : ${perimes
        .map((d) => `né en ${d.annee}, imputable jusqu'en ${d.derniereAnnee}, ${d.montant} FCFA`)
        .join(" ; ")}. Le total encore reportable est de ${deficits.total} FCFA.`,
    });
  }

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

interface FiscalCoherenceSummary {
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
interface DossierFiscalInput {
  company: { id: string; name: string; tvaPeriodicity?: "mensuelle" | "trimestrielle" };
  /** Toutes les écritures du dossier (le module borne l'exercice lui-même). */
  entries: JournalEntry[];
  accounts: Account[];
  declarations: TaxDeclaration[];
  taxAdjustments: TaxAdjustment[];
  /** Taux de TVA de la règle applicable. */
  tvaRate: number;
  /** P182 — libellé du taux (règle, date, vérification), repris par les contrôles. */
  tvaRateLibelle?: string;
  /** P180 — règles fiscales du dossier (fenêtre de report des déficits). */
  taxRules?: TaxRuleRef[];
  /** Exercice contrôlé (AAAA, année de début de l'exercice). */
  exercise: string;
  /**
   * P58 — bornes réelles de l'exercice, quand il n'est pas calendaire
   * (1er juillet → 30 juin). Sans elles, le contrôle borne sur le préfixe
   * d'année et rate six mois de l'exercice.
   */
  bornes?: { startDate: string; endDate: string };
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
  const yearEntries = input.bornes ? entriesDeExercice(input.entries, input.bornes) : entriesForExercise(input.entries, year);
  // P53 — la liquidation vient de la même composition que la page Liasse et
  // l'atelier d'états (`liquidationDossier`) : crédit N-1, retraitements et
  // déficits ne peuvent plus être lus deux fois de deux façons.
  const liquidation = liquidationDossier(
    trialBalance(yearEntries, input.accounts).map((r) => ({ code: r.code, label: r.label, debit: r.debit, credit: r.credit })),
    {
      exercise: year,
      declarations: input.declarations,
      taxAdjustments: input.taxAdjustments,
      taxRules: input.taxRules ?? [],
    },
  );

  const checks = runFiscalChecks({
    declarations: input.declarations,
    entries: yearEntries,
    year: Number(year),
    // P58 — les mois de TVA se lisent sur les bornes de l'exercice.
    bornes: input.bornes,
    tvaPeriodicite: input.company.tvaPeriodicity ?? "mensuelle",
    tvaRate: input.tvaRate,
    tvaRateLibelle: input.tvaRateLibelle,
    taxRules: input.taxRules ?? [],
    liasseIs: liquidation.available
      ? { impotDu: liquidation.impotDu, resultatFiscal: liquidation.resultatFiscal, creditReporte: liquidation.creditReporte }
      : null,
    decisions: input.decisions ?? [],
  });
  return summarizeFiscalChecks(checks);
}

interface DossierControle {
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
