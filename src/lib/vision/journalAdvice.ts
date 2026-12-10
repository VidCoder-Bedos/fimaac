import { isValidIsoDate, resolveAccountingDate } from "../periods";
import type { AccountingPeriod, FiscalYear, Journal, JournalType } from "../types";

/** Nature explicitement confirmée par l'utilisateur, jamais déduite d'un nom de fichier. */
export type Operation = "purchase_invoice" | "sales_invoice" | "bank_settlement" | "cash_settlement" | "bank_fee" | "payroll" | "depreciation" | "adjustment" | "unknown";

type Advice = {
  candidates: Journal[];
  explanation: string;
  warnings: string[];
  dateOk: boolean;
};

const mapping: Record<Operation, { types: JournalType[]; explanation: string }> = {
  purchase_invoice: { types: ["purchases"], explanation: "Constatation de l'achat et de la dette fournisseur. Le règlement est une opération distincte, y compris s'il est immédiat." },
  sales_invoice: { types: ["sales"], explanation: "Constatation de la vente et de la créance client. Le règlement est une opération distincte." },
  bank_settlement: { types: ["bank"], explanation: "Règlement bancaire : à relier à la dette ou à la créance concernée." },
  cash_settlement: { types: ["cash"], explanation: "Règlement en espèces : à relier à la dette ou à la créance concernée." },
  bank_fee: { types: ["bank"], explanation: "Frais prélevés par la banque, sous réserve de vérifier la pièce et le compte bancaire." },
  payroll: { types: ["wages", "misc"], explanation: "Paie : journal de paie ou d'opérations diverses, selon le paramétrage du dossier." },
  depreciation: { types: ["fixed_assets", "misc"], explanation: "Amortissement : vérifier le journal d'immobilisations ou d'opérations diverses et sa destination effective." },
  adjustment: { types: ["accruals", "misc"], explanation: "Régularisation : vérifier le journal de régularisation ou d'opérations diverses et sa destination effective." },
  unknown: { types: [], explanation: "La nature de l'opération n'est pas confirmée : aucun journal ne peut être recommandé." },
};

/** Avis consultatif, sans effet de bord ni choix arbitraire entre journaux compatibles. */
export function adviseJournal(input: { companyId: string; operation: Operation; date: string; journals: Journal[]; fiscalYears: FiscalYear[]; periods: AccountingPeriod[] }): Advice {
  const { companyId, operation, date, journals, fiscalYears, periods } = input;
  const rule = mapping[operation] ?? mapping.unknown;
  const candidates = journals.filter((j) => j.companyId === companyId && rule.types.includes(j.type));
  const warnings: string[] = [];
  if (operation !== "unknown" && candidates.length === 0) warnings.push("Aucun journal compatible dans ce dossier : demandez à un responsable de vérifier le paramétrage.");
  if (candidates.length > 1) warnings.push("Plusieurs journaux sont compatibles : le choix doit être confirmé selon leur usage et leur compte de contrepartie.");
  if (candidates.length > 0) warnings.push("Le statut actif et les comptes associés aux journaux ne sont pas disponibles dans ce modèle : vérification humaine nécessaire.");
  let dateOk = false;
  if (!isValidIsoDate(date)) warnings.push("Indiquez une date comptable valide pour contrôler l'exercice et la période.");
  else {
    const years = fiscalYears.filter((f) => f.companyId === companyId && f.startDate <= date && date <= f.endDate);
    if (years.length > 1) warnings.push("Plusieurs exercices couvrent cette date : corrigez leur chevauchement avant toute saisie.");
    else {
      const placement = resolveAccountingDate(date, fiscalYears, periods, { companyId });
      const matching = periods.filter((p) => p.companyId === companyId && p.fiscalYearId === years[0]?.id && p.startDate <= date && date <= p.endDate);
      dateOk = placement.ok && matching.length === 1 && matching[0].status === "open";
      if (!placement.ok) warnings.push(placement.message);
      else if (matching.length === 0) warnings.push("Aucune période mensuelle enregistrée pour cette date : configurez une période ouverte avant de créer le brouillon.");
      else if (matching.length > 1) warnings.push("Plusieurs périodes couvrent cette date : corrigez leur chevauchement avant toute saisie.");
      else if (matching[0].status !== "open") warnings.push("La période est clôturée.");
    }
  }
  return { candidates, explanation: rule.explanation, warnings, dateOk };
}

/** Un journal n'est présélectionné que s'il est l'unique candidat du dossier. */
export function journalUniquePourOperation(companyId: string, operation: Operation, journals: Journal[]): Journal | null {
  const types = (mapping[operation] ?? mapping.unknown).types;
  const candidates = journals.filter((j) => j.companyId === companyId && types.includes(j.type));
  return candidates.length === 1 ? candidates[0] : null;
}
