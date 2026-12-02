// ============================================================================
// FIMAAC — Réintégrations fiscales proposées
//
// Les réintégrations devaient être saisies de mémoire : il fallait savoir que
// les pénalités fiscales (647) et les dons (6582/6583) ne sont pas déductibles,
// retrouver leurs montants dans la balance, puis recopier le total à la main.
// Ici, rien n'est décidé à la place du fiscaliste : on **signale** un compte
// dont la nature est en principe non déductible, avec son montant, et la
// décision reste un acte humain, tracé comme tel.
// ============================================================================

import type { BalanceRow } from "./liasse";
import type { TaxAdjustment } from "./types";

import { NATURES_RETRAITEMENT } from "./naturesRetraitement";

/** P136 — les natures « par compte » viennent d'un catalogue unique, pas d'une copie. */
const REGLES_COMPTE = NATURES_RETRAITEMENT.filter((n) => n.origine === "compte");

export interface TaxSuggestion {
  /** Identifiant stable : il permet de savoir qu'une proposition a déjà été reprise. */
  id: string;
  label: string;
  type: "reintegration" | "deduction";
  amount: number;
  rationale: string;
  reference: string;
  accounts: { code: string; label: string; amount: number }[];
  /** Un retraitement de même origine a déjà été enregistré pour cet exercice. */
  alreadyRecorded: boolean;
}

/**
 * Construit les propositions pour un exercice.
 * Une proposition à montant nul n'existe pas : on ne propose pas de réintégrer 0.
 */
export function suggestAdjustments(
  balances: BalanceRow[],
  existing: TaxAdjustment[],
  exercise: string,
): TaxSuggestion[] {
  const out: TaxSuggestion[] = [];
  for (const rule of REGLES_COMPTE) {
    const accounts = balances
      .filter((r) => rule.prefixes.some((p) => r.code === p || r.code.startsWith(p)))
      .map((r) => ({ code: r.code, label: r.label || r.code, amount: Math.round((r.debit || 0) - (r.credit || 0)) }))
      .filter((a) => a.amount !== 0)
      .sort((a, b) => a.code.localeCompare(b.code));
    if (accounts.length === 0) continue;
    const amount = accounts.reduce((s, a) => s + a.amount, 0);
    if (amount === 0) continue;
    const id = `${rule.id}/${exercise}`;
    out.push({
      id,
      label: rule.label,
      type: rule.type,
      amount,
      rationale: rule.rationale,
      reference: rule.reference,
      accounts,
      alreadyRecorded: existing.some((a) => a.companyId !== "" && a.suggestionId === id && a.exercise === exercise),
    });
  }
  return out;
}

/** Contrôle lisible : ce qui reste à décider, en clair. */
export function describeSuggestions(suggestions: TaxSuggestion[]): string {
  if (suggestions.length === 0) return "Aucun compte de nature non déductible n'a été trouvé dans la balance.";
  const pending = suggestions.filter((s) => !s.alreadyRecorded);
  if (pending.length === 0) return "Toutes les propositions ont été reprises.";
  const total = pending.reduce((s, x) => s + x.amount, 0);
  return `${pending.length} proposition(s) à décider, pour ${total.toLocaleString("fr-FR")} FCFA.`;
}
