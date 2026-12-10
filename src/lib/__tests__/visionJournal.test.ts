import { describe, expect, it } from "vitest";
import { adviseJournal, type Operation } from "../vision/journalAdvice";
import type { AccountingPeriod, FiscalYear, Journal } from "../types";

const journals: Journal[] = [
  { id: "a", companyId: "one", code: "ACH", name: "Achats", type: "purchases", createdAt: "" },
  { id: "v", companyId: "one", code: "VTE", name: "Ventes", type: "sales", createdAt: "" },
  { id: "b", companyId: "one", code: "BAQ", name: "Banque", type: "bank", createdAt: "" },
  { id: "c", companyId: "one", code: "CAI", name: "Caisse", type: "cash", createdAt: "" },
  { id: "other", companyId: "two", code: "ACH2", name: "Autre dossier", type: "purchases", createdAt: "" },
];
const fiscalYears: FiscalYear[] = [{ id: "fy", companyId: "one", label: "2026", startDate: "2026-01-01", endDate: "2026-12-31", status: "open" }];
const periods: AccountingPeriod[] = [{ id: "p", companyId: "one", fiscalYearId: "fy", label: "janvier", month: 1, year: 2026, startDate: "2026-01-01", endDate: "2026-01-31", status: "open" }];
const input = { companyId: "one", operation: "purchase_invoice" as Operation, date: "2026-01-15", journals, fiscalYears, periods };

describe("Conseil de journal consultatif", () => {
  it("distingue constatation et règlement sans mélanger les entreprises", () => {
    const purchase = adviseJournal(input);
    expect(purchase.candidates.map((j) => j.id)).toEqual(["a"]);
    expect(purchase.explanation).toContain("distincte");
    expect(purchase.dateOk).toBe(true);
    expect(adviseJournal({ ...input, operation: "bank_settlement" }).candidates.map((j) => j.id)).toEqual(["b"]);
    expect(adviseJournal({ ...input, operation: "cash_settlement" }).candidates.map((j) => j.id)).toEqual(["c"]);
  });
  it("ne devine pas la nature et ne crée pas de journal manquant", () => {
    expect(adviseJournal({ ...input, operation: "unknown" }).candidates).toEqual([]);
    const result = adviseJournal({ ...input, journals: [] });
    expect(result.candidates).toEqual([]);
    expect(result.warnings.join(" ")).toContain("Aucun journal compatible");
  });
  it("ne choisit pas arbitrairement entre plusieurs journaux", () => {
    const result = adviseJournal({ ...input, journals: [...journals, { ...journals[0], id: "a2", code: "ACH2" }] });
    expect(result.candidates).toHaveLength(2);
    expect(result.warnings.join(" ")).toContain("Plusieurs journaux");
  });
  it("refuse de confirmer une date invalide, clôturée ou ambiguë", () => {
    expect(adviseJournal({ ...input, date: "2026-02-30" }).dateOk).toBe(false);
    expect(adviseJournal({ ...input, periods: [{ ...periods[0], status: "closed" }] }).dateOk).toBe(false);
    expect(adviseJournal({ ...input, fiscalYears: [{ ...fiscalYears[0], status: "closed" }] }).dateOk).toBe(false);
    expect(adviseJournal({ ...input, periods: [] }).dateOk).toBe(false);
    const overlapPeriods = adviseJournal({ ...input, periods: [...periods, { ...periods[0], id: "p2" }] });
    expect(overlapPeriods.dateOk).toBe(false);
    expect(overlapPeriods.warnings.join(" ")).toContain("chevauchement");
    const overlap = adviseJournal({ ...input, fiscalYears: [...fiscalYears, { ...fiscalYears[0], id: "fy2" }] });
    expect(overlap.dateOk).toBe(false);
    expect(overlap.warnings.join(" ")).toContain("chevauchement");
  });
  it("avertit si le modèle ne peut contrôler ni statut actif ni compte de journal", () => {
    expect(adviseJournal(input).warnings.join(" ")).toContain("statut actif");
  });
});

describe("Présélection prudente du journal", () => {
  it("choisit le seul journal adapté du dossier et distingue facture et règlement", async () => {
    const { journalUniquePourOperation } = await import("../vision/journalAdvice");
    expect(journalUniquePourOperation("one", "purchase_invoice", journals)?.id).toBe("a");
    expect(journalUniquePourOperation("one", "bank_settlement", journals)?.id).toBe("b");
    expect(journalUniquePourOperation("one", "unknown", journals)).toBeNull();
  });
  it("ne choisit rien si aucun ou plusieurs journaux sont compatibles", async () => {
    const { journalUniquePourOperation } = await import("../vision/journalAdvice");
    expect(journalUniquePourOperation("missing", "purchase_invoice", journals)).toBeNull();
    expect(journalUniquePourOperation("one", "purchase_invoice", [...journals, { ...journals[0], id: "a2" }])).toBeNull();
  });
});
