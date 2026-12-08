// ============================================================================
// FIMAAC — Rattachement d'une date comptable à son exercice et à sa période
//
// Constat d'audit : une écriture datée hors exercice était rattachée à la
// **première période du dossier**, et son `fiscalYearId` au **premier exercice**
// trouvé. Deux effets pervers, tous deux silencieux : l'écriture apparaissait
// dans les états d'un exercice qu'elle ne concernait pas, et le contrôle de
// période clôturée portait sur la mauvaise période — donc une saisie pouvait
// atterrir dans un exercice clos.
//
// Règle retenue ici : une date est acceptée pour ce qu'elle est, ou refusée en
// le disant. Jamais déplacée.
// ============================================================================
import type { AccountingPeriod, FiscalYear } from "./types";
import type { Langue } from "./i18n";
import { langueDuDossier, messageRefus } from "./refusAction";

type PlacementCode =
  | "ok"
  | "invalid-date"
  | "outside-fiscal-year"
  | "closed-fiscal-year"
  | "closed-period"
  | "ambiguous";

interface DatePlacement {
  ok: boolean;
  code: PlacementCode;
  /** Message prêt à afficher, nommant la date et le motif. */
  message: string;
  fiscalYear: FiscalYear | null;
  period: AccountingPeriod | null;
  /**
   * Vrai quand l'exercice est ouvert mais que la période mensuelle n'existe pas
   * encore : l'appelant la crée, plutôt que de détourner une autre période.
   */
  periodCreated: boolean;
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export const isValidIsoDate = (value: unknown): value is string => {
  if (typeof value !== "string" || !ISO.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
};

const MONTHS = [
  "janvier", "février", "mars", "avril", "mai", "juin",
  "juillet", "août", "septembre", "octobre", "novembre", "décembre",
];

/** P201 — les mêmes mois, dans l'autre langue : un refus anglais ne dit pas « décembre ». */
const MONTHS_EN = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const monthLabel = (iso: string, langue: Langue = "fr") => {
  const [y, m] = iso.split("-");
  const noms = langue === "en" ? MONTHS_EN : MONTHS;
  return `${noms[Number(m) - 1]} ${y}`;
};

/** Exercice qui contient la date (bornes incluses), le plus récent en cas de chevauchement. */
export function fiscalYearFor(date: string, fiscalYears: FiscalYear[]): FiscalYear | null {
  const matching = fiscalYears.filter((f) => f.startDate <= date && date <= f.endDate);
  if (matching.length === 0) return null;
  return matching.sort((a, b) => b.startDate.localeCompare(a.startDate))[0];
}

/** Liste lisible des exercices du dossier, pour un message d'erreur utile. */
export function describeFiscalYears(fiscalYears: FiscalYear[], langue: Langue = "fr"): string {
  if (fiscalYears.length === 0) return messageRefus("EXERCICES_AUCUN", undefined, langue);
  return fiscalYears
    .slice()
    .sort((a, b) => a.startDate.localeCompare(b.startDate))
    .map((f) => `${f.label} (${f.startDate} → ${f.endDate}${f.status === "closed" ? messageRefus("EXERCICES_CLOS", undefined, langue) : ""})`)
    .join(" · ");
}

/**
 * P47 — écritures d'un mois civil (mois 0-indexé, comme `Date`).
 *
 * Une déclaration TVA porte sur **sa** période : additionner tout l'exercice
 * faisait déclarer en novembre la TVA des douze mois, et chaque mois suivant
 * re-déclarait la même chose. Le filtre lit la date comptable de la pièce.
 */
export function entriesForMonth<T extends { date: string }>(entries: T[], year: number, month: number): T[] {
  const prefix = `${year}-${String(month + 1).padStart(2, "0")}`;
  return entries.filter((e) => String(e.date ?? "").startsWith(prefix));
}

/**
 * P55 — les écritures d'un exercice (AAAA), et **seulement** celles-là.
 *
 * Un exercice comptable est identifié par son année de rattachement partout
 * dans le produit (périodes, mois, trimestres, FEC, liasse) : cette fonction est
 * la seule définition de ce filtre. Sans elle, l'IS se calculait sur tout
 * l'historique du dossier — une déclaration 2025 pouvait porter les écritures
 * de 2026.
 */
export function entriesForExercise<T extends { date: string }>(entries: T[], exercise: string | number): T[] {
  // Comparaison sur l'année exacte (4 chiffres) : « 202 » ne ramasse pas 2026.
  const year = String(exercise).slice(0, 4);
  return entries.filter((e) => String(e.date ?? "").slice(0, 4) === year);
}

/** P48 — trimestre civil (1 à 4) d'un mois 0-indexé. */
export function quarterOf(month: number): 1 | 2 | 3 | 4 {
  return (Math.floor(month / 3) + 1) as 1 | 2 | 3 | 4;
}

/**
 * P48 — écritures d'un trimestre civil (mois de 0 à 11).
 * Une déclaration trimestrielle couvre trois mois consécutifs ; aucun mois
 * n'appartient à deux trimestres, donc aucun euro n'est déclaré deux fois.
 */
export function entriesForQuarter<T extends { date: string }>(entries: T[], year: number, quarter: 1 | 2 | 3 | 4): T[] {
  const start = (quarter - 1) * 3;
  const prefixes = [start, start + 1, start + 2].map((m) => `${year}-${String(m + 1).padStart(2, "0")}`);
  return entries.filter((e) => prefixes.some((p) => String(e.date ?? "").startsWith(p)));
}

/**
 * Résout l'exercice et la période d'une date comptable.
 * Ne modifie rien : retourne un diagnostic que l'appelant applique.
 */
export function resolveAccountingDate(
  date: string,
  fiscalYears: FiscalYear[],
  periods: AccountingPeriod[],
  opts: { companyId?: string } = {},
): DatePlacement {
  const fail = (code: PlacementCode, message: string, fy: FiscalYear | null = null, period: AccountingPeriod | null = null): DatePlacement => ({
    ok: false, code, message, fiscalYear: fy, period, periodCreated: false,
  });

  if (!isValidIsoDate(date)) {
    return fail("invalid-date", messageRefus("PLACEMENT_DATE_INVALIDE", { date: String(date) }));
  }

  const scopedYears = opts.companyId ? fiscalYears.filter((f) => f.companyId === opts.companyId) : fiscalYears;
  const fy = fiscalYearFor(date, scopedYears);
  if (!fy) {
    const langue = langueDuDossier();
    return fail(
      "outside-fiscal-year",
      messageRefus("PLACEMENT_HORS_EXERCICE", { date, exercices: describeFiscalYears(scopedYears, langue) }, langue),
    );
  }
  if (fy.status === "closed") {
    return fail("closed-fiscal-year", messageRefus("PLACEMENT_EXERCICE_CLOS", { exercice: fy.label, date }), fy);
  }

  const month = Number(date.slice(5, 7));
  const year = Number(date.slice(0, 4));
  const scopedPeriods = periods.filter((p) => (!opts.companyId || p.companyId === opts.companyId) && p.month === month && p.year === year);
  const period = scopedPeriods.find((p) => p.fiscalYearId === fy.id) ?? scopedPeriods[0] ?? null;

  if (period) {
    if (period.status === "closed") {
      const langue = langueDuDossier();
      return fail("closed-period", messageRefus("PLACEMENT_PERIODE_CLOTUREE", { periode: monthLabel(date, langue), date }, langue), fy, period);
    }
    return {
      ok: true,
      code: "ok",
      message: messageRefus("PLACEMENT_RATTACHEE", { exercice: fy.label, periode: monthLabel(date, langueDuDossier()) }),
      fiscalYear: fy,
      period,
      periodCreated: false,
    };
  }

  // Aucune période pour ce mois, mais l'exercice est ouvert : la période sera
  // créée par l'appelant (et tracée), au lieu de détourner une autre période.
  return {
    ok: true,
    code: "ok",
    message: messageRefus("PLACEMENT_PERIODE_CREEE", { periode: monthLabel(date, langueDuDossier()), exercice: fy.label }),
    fiscalYear: fy,
    period: null,
    periodCreated: true,
  };
}

/**
 * P64 — verrou d'écriture : la date tombe-t-elle dans un exercice ou une période
 * **clos** ? S'appuie sur `resolveAccountingDate`, seule source de vérité des
 * dates comptables : aucune seconde logique de bornes ici. Seules les clôtures
 * bloquent — une date invalide ou hors exercice reste du ressort de la saisie.
 */
export function verrouEcriture(
  date: string,
  fiscalYears: FiscalYear[],
  periods: AccountingPeriod[],
  companyId?: string,
): { bloque: boolean; message: string } {
  const placement = resolveAccountingDate(date, fiscalYears, periods, { companyId });
  if (placement.ok) return { bloque: false, message: "" };
  if (placement.code !== "closed-period" && placement.code !== "closed-fiscal-year") {
    return { bloque: false, message: "" };
  }
  return { bloque: true, message: placement.message };
}

interface PlacementAnomaly {
  entryId: string;
  number: string;
  date: string;
  reason: string;
}

interface PlacementAudit {
  ok: boolean;
  checked: number;
  anomalies: PlacementAnomaly[];
  /** Écritures rattachées à un exercice qui ne contient pas leur date. */
  wrongFiscalYear: number;
  /** Écritures rattachées à une période qui ne contient pas leur date. */
  wrongPeriod: number;
  /** Écritures sans exercice ou sans période. */
  unassigned: number;
}

/**
 * Contrôle l'héritage : une écriture doit être rattachée à l'exercice et à la
 * période qui contiennent sa date. Les écarts sont listés, jamais corrigés
 * d'office — déplacer une écriture est un acte comptable, pas un nettoyage.
 */
export function auditFiscalYearPlacement(
  entries: { id: string; number: string; date: string; fiscalYearId: string; periodId: string }[],
  fiscalYears: FiscalYear[],
  periods: AccountingPeriod[],
): PlacementAudit {
  const fyById = new Map(fiscalYears.map((f) => [f.id, f]));
  const periodById = new Map(periods.map((p) => [p.id, p]));
  const anomalies: PlacementAnomaly[] = [];
  let wrongFiscalYear = 0;
  let wrongPeriod = 0;
  let unassigned = 0;

  for (const e of entries) {
    const fy = fyById.get(e.fiscalYearId);
    const period = periodById.get(e.periodId);
    if (!fy || !period) {
      unassigned += 1;
      anomalies.push({ entryId: e.id, number: e.number, date: e.date, reason: !fy ? messageRefus("ANOMALIE_EXERCICE_INCONNU") : messageRefus("ANOMALIE_PERIODE_INCONNUE") });
      continue;
    }
    if (!(fy.startDate <= e.date && e.date <= fy.endDate)) {
      wrongFiscalYear += 1;
      anomalies.push({ entryId: e.id, number: e.number, date: e.date, reason: messageRefus("ANOMALIE_HORS_EXERCICE", { exercice: fy.label, debut: fy.startDate, fin: fy.endDate }) });
      continue;
    }
    if (!(period.startDate <= e.date && e.date <= period.endDate)) {
      // La période se termine parfois au 28 dans les jeux de données : on
      // tolère le mois, on refuse l'écart d'exercice ou de mois.
      const sameMonth = period.startDate.slice(0, 7) === e.date.slice(0, 7);
      if (!sameMonth) {
        wrongPeriod += 1;
        anomalies.push({ entryId: e.id, number: e.number, date: e.date, reason: messageRefus("ANOMALIE_HORS_PERIODE", { periode: period.startDate.slice(0, 7) }) });
      }
    }
  }

  return {
    ok: anomalies.length === 0,
    checked: entries.length,
    anomalies,
    wrongFiscalYear,
    wrongPeriod,
    unassigned,
  };
}

/**
 * P56 — l'exercice **ouvert** d'un dossier, celui sur lequel ses écrans doivent
 * travailler par défaut.
 *
 * Les écrans prenaient `new Date().getFullYear()` : un dossier dont l'exercice
 * ouvert est 2025 (clôture 2026 en préparation) voyait ses contrôles fiscaux, sa
 * liasse et son IS calculés sur 2026 — un exercice vide, ou pas le sien.
 * Règle : l'exercice ouvert qui contient la date du jour, sinon le plus récent
 * des exercices ouverts, sinon l'année civile du jour.
 */
export function exerciceOuvert(
  fiscalYears: FiscalYear[],
  companyId: string,
  today: Date = new Date(),
): string {
  const ouverts = fiscalYears
    .filter((f) => f.companyId === companyId && f.status === "open")
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  const iso = today.toISOString().slice(0, 10);
  const contenant = ouverts.find((f) => f.startDate <= iso && iso <= f.endDate);
  const choisi = contenant ?? ouverts.at(-1);
  return choisi ? choisi.startDate.slice(0, 4) : String(today.getFullYear());
}

/**
 * P58 — un exercice comptable n'est pas forcément l'année civile.
 *
 * Tout le produit identifie un exercice par une **année de rattachement** (celle
 * de son `startDate`), convention qui tient pour un exercice calendaire comme
 * pour un exercice décalé (1er juillet → 30 juin). Mais les écritures, elles,
 * doivent être bornées par les **dates** de l'exercice, pas par le préfixe de
 * l'année : un exercice 2025-07-01 → 2026-06-30 porte des pièces datées 2025
 * *et* 2026, et ignore les pièces de 2025 antérieures à son ouverture.
 */

/** Clef d'exercice = année de début (`startDate`), ex. « 2025 ». */
export function anneeExercice(fiscalYear: FiscalYear): string {
  return fiscalYear.startDate.slice(0, 4);
}

/** Libellé d'exercice : « Exercice 2026 » ou, s'il est décalé, ses deux bornes. */
export function libelleExercice(fiscalYear: FiscalYear): string {
  const debut = fiscalYear.startDate.slice(0, 4);
  const fin = fiscalYear.endDate.slice(0, 4);
  return debut === fin ? `Exercice ${debut}` : `Exercice ${debut}-${fin}`;
}

/** Exercice du dossier dont la clef est `annee` (année de début). */
export function exerciceDe(
  fiscalYears: FiscalYear[],
  companyId: string,
  annee: string | number,
): FiscalYear | undefined {
  const clef = String(annee);
  return fiscalYears
    .filter((f) => f.companyId === companyId && anneeExercice(f) === clef)
    .sort((a, b) => a.startDate.localeCompare(b.startDate))
    .at(-1);
}



/** Écritures d'un exercice, **bornes incluses** (dates `AAAA-MM-JJ`). */
export function entriesDeExercice<T extends { date: string }>(
  entries: T[],
  bornes: { startDate: string; endDate: string },
): T[] {
  return entries.filter((e) => {
    const d = String(e.date ?? "").slice(0, 10);
    return d >= bornes.startDate && d <= bornes.endDate;
  });
}
