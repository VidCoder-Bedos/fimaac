// ============================================================================
// FIMAAC — Autoliquidation de la TVA sur les achats intracommunautaires (P35)
//
// Un achat auprès d'un fournisseur établi hors du pays ne porte pas de TVA
// facturée : c'est **l'acheteur** qui la doit et la déduit dans le même
// mouvement. Deux lignes, même montant, comptes différents :
//
//   débit  4452  TVA récupérable sur achats        (déduction)
//   crédit 4456  TVA transférée par d'autres entreprises (dette envers l'État)
//
// Le net à payer ne bouge pas — mais la déclaration, elle, doit porter les deux
// montants : une TVA « autoliquidée » absente n'est pas neutre, elle est
// invisible. Deux comptes, deux rôles, jamais un seul.
//
// Principe : on ne devine pas qu'un achat est intracommunautaire. La ligne le
// **déclare** par son code taxe (`AUTOLIQ`, `AUTOLIQ18`, `AUTOLIQ9`), comme les
// autres codes du produit. Sans code, le module ne suppose rien.
// ============================================================================
import type { JournalEntry, JournalEntryLine } from "./types";

/** Codes taxe qui déclarent une autoliquidation, avec leur taux. */
export const AUTOLIQ_TAX_CODES: Record<string, number> = {
  AUTOLIQ: 18,
  AUTOLIQ18: 18,
  AUTOLIQ_18: 18,
  AUTOLIQUIDATION: 18,
  AUTOLIQ9: 9,
  AUTOLIQ_9: 9,
};

/** Dette de TVA autoliquidée — « TVA transférée par d'autres entreprises » (plan SYSCOHADA, 44). */
export const AUTOLIQ_DUE_ACCOUNT = "4456";
/** Déduction de la TVA autoliquidée — « TVA récupérable sur achats » (plan SYSCOHADA, 445). */
export const AUTOLIQ_DEDUCTIBLE_ACCOUNT = "4452";

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Taux porté par un code d'autoliquidation, ou null si le code n'en est pas un. */
export function rateFromAutoliqCode(code: string | null | undefined): number | null {
  if (!code) return null;
  const key = String(code).trim().toUpperCase();
  return key in AUTOLIQ_TAX_CODES ? AUTOLIQ_TAX_CODES[key] : null;
}

/** Un achat : classe 2 (immobilisation) ou 6 (charge) — jamais un compte d'État. */
export function isPurchaseAccount(code: string): boolean {
  return code.startsWith("2") || code.startsWith("6");
}

export interface AutoliquidationStatus {
  /** Au moins une ligne d'achat porte un code d'autoliquidation. */
  required: boolean;
  /** Base HT déclarée autoliquidable. */
  base: number;
  /** Taux unique, ou null si plusieurs taux cohabitent dans l'écriture. */
  rate: number | null;
  /** TVA autoliquidable = Σ base × taux. */
  montant: number;
  /** TVA déjà portée au crédit du 4456. */
  booked: number;
  /** Ce qu'il reste à comptabiliser (jamais négatif). */
  missing: number;
  /** Déductions déjà portées sur les comptes 445x (hors 4456). */
  deducted: number;
  /** Dette et déduction du même montant : la neutralité est atteinte. */
  neutral: boolean;
}

const NO_STATUS: AutoliquidationStatus = {
  required: false, base: 0, rate: null, montant: 0, booked: 0, missing: 0, deducted: 0, neutral: false,
};

/**
 * État d'autoliquidation d'une écriture : ce qui est déclaré, ce qui est
 * comptabilisé, ce qui manque. Aucune écriture n'est supposée autoliquidable.
 */
export function autoliquidationStatus(entry: Pick<JournalEntry, "lines">): AutoliquidationStatus {
  const byRate = new Map<number, number>();
  let booked = 0;
  let deducted = 0;

  for (const line of entry.lines) {
    const debit = line.debit || 0;
    const credit = line.credit || 0;
    if (line.accountId === AUTOLIQ_DUE_ACCOUNT) {
      booked += credit - debit;
      continue;
    }
    if (line.accountId.startsWith("445")) {
      deducted += debit - credit;
      continue;
    }
    const rate = rateFromAutoliqCode(line.taxCode);
    if (rate === null || !isPurchaseAccount(line.accountId)) continue;
    const base = debit - credit;
    if (!base) continue;
    byRate.set(rate, (byRate.get(rate) ?? 0) + base);
  }

  if (byRate.size === 0) return { ...NO_STATUS, booked: round2(booked), deducted: round2(deducted) };

  const rates = [...byRate.keys()];
  let montant = 0;
  let base = 0;
  for (const [rate, value] of byRate) {
    montant += (value * rate) / 100;
    base += value;
  }
  montant = round2(montant);
  base = round2(base);
  const bookedR = round2(booked);
  const missing = round2(Math.max(0, montant - bookedR));
  return {
    required: true,
    base,
    rate: rates.length === 1 ? rates[0] : null,
    montant,
    booked: bookedR,
    missing,
    deducted: round2(deducted),
    neutral: bookedR > 0 && Math.abs(bookedR - montant) < 0.01 && deducted + 0.01 >= bookedR,
  };
}

/** Les deux lignes d'autoliquidation, équilibrées par construction. */
export function autoliquidationLines(montant: number, label = "TVA autoliquidée sur achat intracommunautaire"): Pick<JournalEntryLine, "accountId" | "label" | "debit" | "credit">[] {
  const m = round2(montant);
  if (!(m > 0)) return [];
  return [
    { accountId: AUTOLIQ_DEDUCTIBLE_ACCOUNT, label: `${label} — déductible`, debit: m, credit: 0 },
    { accountId: AUTOLIQ_DUE_ACCOUNT, label: `${label} — due`, debit: 0, credit: m },
  ];
}

export interface AutoliquidationLine {
  id: string;
  number: string;
  montant: number;
  missing: number;
}

export interface AutoliquidationSummary {
  /** Nombre d'écritures déclarant une autoliquidation. */
  count: number;
  /** TVA autoliquidable totale. */
  montant: number;
  /** TVA effectivement portée en 4456. */
  booked: number;
  /** Ce qui reste à comptabiliser. */
  missing: number;
  /** Écritures incomplètes, de la plus grosse à la plus petite. */
  incomplete: AutoliquidationLine[];
}

/** Synthèse pour un périmètre d'écritures (les validées, en pratique). */
export function autoliquidationSummary(entries: Pick<JournalEntry, "id" | "number" | "lines">[]): AutoliquidationSummary {
  let count = 0;
  let montant = 0;
  let booked = 0;
  let missing = 0;
  const incomplete: AutoliquidationLine[] = [];

  for (const entry of entries) {
    const status = autoliquidationStatus(entry);
    if (!status.required) continue;
    count += 1;
    montant += status.montant;
    booked += status.booked;
    missing += status.missing;
    if (status.missing > 0.5) incomplete.push({ id: entry.id, number: entry.number, montant: status.montant, missing: status.missing });
  }

  incomplete.sort((a, b) => b.missing - a.missing);
  return {
    count,
    montant: round2(montant),
    booked: round2(booked),
    missing: round2(missing),
    incomplete,
  };
}
