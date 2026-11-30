// ============================================================================
// FIMAAC — Extensions du Regulatory Engine (Référentiel Togo 2026)
// TVM, TPU, IRPP par catégorie, réconciliation TVA, CHECK-UP CLIENT.
// Chaque règle : source → article → date d'effet → taux → formule → régime.
// ============================================================================
import type { JournalEntry,  } from "./types";
import { movementsByAccount, financialSummary } from "./accounting";

// ==================== RÉGIMES FISCAUX ====================
export interface CompanyProfile {
  legalForm: string;
  taxRegime: string;
  vatPayer: boolean;
  hasEmployees: boolean;
  sector: string;
  capital: number;
  isTransporter?: boolean;
  hasVehicles?: boolean;
  hasRealEstateIncome?: boolean;
}





















// ==================== RÉCONCILIATION TVA ====================
export interface VatAnomaly {
  code: string;
  level: "info" | "warning" | "critical";
  message: string;
  amount?: number;
}

export interface VatReconciliationResult {
  /** CA comptable (classe 7). */
  caComptable: number;
  /** CA théorique déduit de la TVA collectée. */
  caTva: number;
  ecartCa: number;
  /** TVA collectée (compte 443). */
  tvaCollecteeCompta: number;
  /** TVA récupérable (compte 445). */
  tvaDeductibleCompta: number;
  /** TVA nette calculée. */
  tvaNetteCalculee: number;
  status: "ok" | "warning" | "critical";
  anomalies: VatAnomaly[];
}

export function reconcileVAT(entries: JournalEntry[], vatRate: number = 18): VatReconciliationResult {
  const moves = movementsByAccount(entries);
  const sum = financialSummary(entries);

  // CA comptable = classe 7
  const caComptable = sum.produits;

  // TVA collectée = compte 443 (crédit - débit)
  let tvaCollectee = 0;
  let tvaDeductible = 0;
  for (const [code, m] of moves) {
    if (code.startsWith("443")) tvaCollectee += m.credit - m.debit;
    if (code.startsWith("445")) tvaDeductible += m.debit - m.credit;
  }
  const tvaNetteCalculee = Math.max(0, tvaCollectee - tvaDeductible);
  const caTvaTheorique = vatRate > 0 ? Math.round((tvaCollectee / vatRate) * 100) : 0;
  const ecartCa = caComptable - caTvaTheorique;

  const anomalies: VatAnomaly[] = [];

  // Écart CA
  if (Math.abs(ecartCa) > 100000) {
    anomalies.push({
      code: "ECART_CA_TVA",
      level: ecartCa > 1000000 ? "critical" : "warning",
      message: `Écart de ${Math.abs(ecartCa).toLocaleString("fr-FR")} FCFA entre le CA comptable et le CA TVA théorique.`,
      amount: ecartCa,
    });
  }

  // TVA collectée négative
  if (tvaCollectee < 0) {
    anomalies.push({
      code: "TVA_COLLECTEE_NEGATIVE",
      level: "critical",
      message: "TVA collectée négative — vérifiez les imputations au compte 443.",
      amount: tvaCollectee,
    });
  }

  // Crédit de TVA
  if (tvaDeductible > tvaCollectee) {
    anomalies.push({
      code: "CREDIT_TVA",
      level: "info",
      message: `Crédit de TVA de ${(tvaDeductible - tvaCollectee).toLocaleString("fr-FR")} FCFA — reportable.`,
      amount: tvaDeductible - tvaCollectee,
    });
  }

  const status = anomalies.some((a) => a.level === "critical") ? "critical"
    : anomalies.some((a) => a.level === "warning") ? "warning" : "ok";

  return {
    caComptable,
    caTva: caTvaTheorique,
    ecartCa,
    tvaCollecteeCompta: tvaCollectee,
    tvaDeductibleCompta: tvaDeductible,
    tvaNetteCalculee,
    status,
    anomalies,
  };
}






















