/**
 * P53 — une seule composition de la liquidation, pour les trois écrans.
 *
 * P44/P45/P46 avaient branché le crédit N-1, les retraitements et les déficits
 * dans la liquidation de la liasse — mais la page Liasse les composait
 * elle-même, et l'atelier d'états exportait la liasse **sans** eux. La même
 * balance produisait donc deux feuilles « Liquidation » différentes : un IS
 * dû identique, un crédit reportable qui variait de 318 100.
 */
import { describe, expect, it } from "vitest";
import { buildLiasseLiquidation, liquidationDossier, liquidationOptionsDossier } from "../liasseLiquidation";
import { buildLiasseWorkbook, buildStatements, runChecks, type BalanceRow } from "../liasse";
import { trialBalance } from "../accounting";
import { seedDatabase } from "../seed";
import { getDB, resetDB } from "../store";
import { fiscalChecksPourDossier } from "../fiscalCoherence";
import type { TaxAdjustment, TaxDeclaration } from "../types";

const YEAR = new Date().getFullYear();
const EXERCICE = String(YEAR);

/** Balance de démonstration équilibrée : CA 20 190 000, perte 479 805, acompte 441 de 520 000. */
const DEMO: BalanceRow[] = [
  { code: "101", label: "Capital", debit: 0, credit: 20_000_000 },
  { code: "401", label: "Fournisseurs", debit: 0, credit: 6_999_805 },
  { code: "441", label: "État, impôt sur les bénéfices", debit: 520_000, credit: 0 },
  { code: "521", label: "Banque", debit: 26_000_000, credit: 0 },
  { code: "601", label: "Achats", debit: 20_669_805, credit: 0 },
  { code: "701", label: "Ventes", debit: 0, credit: 20_190_000 },
];
const INFO = { name: "Démo SARL", nif: "1000001", rccm: "TG-LOM-2020", form: "SARL", exercise: EXERCICE, currency: "FCFA (XOF)" };

function isDeclaration(periodLabel: string, extra: Partial<TaxDeclaration> = {}): TaxDeclaration {
  return {
    id: `is-${periodLabel}`, companyId: "c1", taxCode: "IS", periodLabel,
    base: 0, amount: 0, breakdown: [], status: "ready", dueDate: `${YEAR}-04-30`,
    createdAt: `${YEAR}-01-01T00:00:00Z`, ...extra,
  };
}

function readLiquidationSheet(cells: Map<string, number>, wb: Awaited<ReturnType<typeof buildLiasseWorkbook>>) {
  const ws = wb.getWorksheet("Liquidation")!;
  ws.eachRow((row) => {
    const ref = String(row.getCell(1).value ?? "");
    const amount = row.getCell(3).value;
    if (ref && typeof amount === "number") cells.set(ref, amount);
  });
  return cells;
}

describe("liquidationOptionsDossier — crédit, retraitements et déficits lus une fois (P53)", () => {
  it("lit le crédit d'impôt dans la déclaration IS de l'exercice précédent", () => {
    const opts = liquidationOptionsDossier({
      exercise: EXERCICE,
      declarations: [isDeclaration(`Exercice ${YEAR - 1}`, { creditReporte: 318_100 })],
      taxAdjustments: [],
    });
    expect(opts.creditAnterieur).toBe(318_100);
    expect(opts.deficitsReportables).toBe(0);
    expect(opts.adjustments).toEqual({ reintegrations: 0, deductions: 0 });
  });

  it("n'emprunte pas le crédit d'un exercice plus ancien", () => {
    const opts = liquidationOptionsDossier({
      exercise: EXERCICE,
      declarations: [
        isDeclaration(`Exercice ${YEAR - 2}`, { creditReporte: 500_000 }),
        isDeclaration(`Exercice ${YEAR - 1}`, { creditReporte: 0 }),
      ],
      taxAdjustments: [],
    });
    expect(opts.creditAnterieur).toBe(0);
  });

  it("borne les retraitements à l'exercice de la liasse", () => {
    const adjustments: TaxAdjustment[] = [
      { id: "a1", companyId: "c1", exercise: EXERCICE, type: "reintegration", label: "Amendes", amount: 700_000, reference: "" },
      { id: "a2", companyId: "c1", exercise: String(YEAR - 1), type: "reintegration", label: "Autre exercice", amount: 9_999_999, reference: "" },
    ] as TaxAdjustment[];
    const opts = liquidationOptionsDossier({ exercise: EXERCICE, declarations: [], taxAdjustments: adjustments });
    expect(opts.adjustments).toEqual({ reintegrations: 700_000, deductions: 0 });
    // Et la conséquence sur la liquidation : −479 805 + 700 000 = 220 195 → 220 000.
    const liq = liquidationDossier(DEMO, { exercise: EXERCICE, declarations: [], taxAdjustments: adjustments });
    expect(liq.resultatFiscal).toBe(220_000);
    expect(liq.impotCalcule).toBe(59_400);
    expect(liq.impotDu).toBe(201_900);
  });

  it("reprend le déficit né d'un exercice antérieur déficitaire", () => {
    // Le déficit se déduit du résultat fiscal déclaré (négatif), pas d'un champ saisi.
    const declarations = [isDeclaration(`Exercice ${YEAR - 1}`, { resultatFiscal: -900_000, base: -900_000 } as Partial<TaxDeclaration>)];
    const opts = liquidationOptionsDossier({ exercise: EXERCICE, declarations, taxAdjustments: [] });
    expect(opts.deficitsReportables).toBe(900_000);
    // L'exercice est lui-même en perte : rien à imputer, le déficit reste ouvert.
    const liq = liquidationDossier(DEMO, { exercise: EXERCICE, declarations, taxAdjustments: [] });
    expect(liq.deficitImpute).toBe(0);
    expect(liq.deficitRestant).toBe(900_000);
    expect(liq.impotDu).toBe(201_900); // le minimum de perception reste dû
  });

  it("rend exactement la liquidation de la balance quand le dossier est vierge", () => {
    const ctx = { exercise: EXERCICE, declarations: [], taxAdjustments: [] };
    const liq = liquidationDossier(DEMO, ctx);
    const ref = buildLiasseLiquidation(DEMO);
    expect(liq).toEqual(ref);
    expect(liq.impotDu).toBe(201_900);
    expect(liq.creditReporte).toBe(318_100);
  });
});

describe("la feuille « Liquidation » ne dépend plus de l'écran qui l'exporte (P53)", () => {
  const declarations = [isDeclaration(`Exercice ${YEAR - 1}`, { creditReporte: 318_100 })];

  it("atelier d'états : avec la composition partagée, le crédit N-1 est imputé", async () => {
    const checks = runChecks(buildStatements(DEMO));
    const options = liquidationOptionsDossier({ exercise: EXERCICE, declarations, taxAdjustments: [] });
    const cells = readLiquidationSheet(new Map(), await buildLiasseWorkbook(INFO, [], DEMO, checks, { liquidation: options }));
    expect(cells.get("H15")).toBe(201_900);
    expect(cells.get("H20")).toBe(318_100);
    expect(cells.get("H30")).toBe(636_200);
  });

  it("sans composition (l'atelier avant P53), la même balance perd 318 100 de crédit", async () => {
    const checks = runChecks(buildStatements(DEMO));
    const cells = readLiquidationSheet(new Map(), await buildLiasseWorkbook(INFO, [], DEMO, checks));
    expect(cells.get("H15")).toBe(201_900);
    // L'écart mesuré : crédit imputé 0 au lieu de 318 100, report 318 100 au lieu de 636 200.
    expect(cells.get("H20") ?? 0).toBe(0);
    expect(cells.get("H30")).toBe(318_100);
  });

  it("page Liasse et atelier produisent la même feuille pour la même balance", async () => {
    const options = liquidationOptionsDossier({ exercise: EXERCICE, declarations, taxAdjustments: [] });
    const checks = runChecks(buildStatements(DEMO));
    const a = readLiquidationSheet(new Map(), await buildLiasseWorkbook(INFO, [], DEMO, checks, { liquidation: options }));
    const b = readLiquidationSheet(new Map(), await buildLiasseWorkbook(INFO, [], DEMO, checks, { liquidation: liquidationOptionsDossier({ exercise: EXERCICE, declarations, taxAdjustments: [] }) }));
    expect([...a.entries()].sort()).toEqual([...b.entries()].sort());
  });
});

describe("la liquidation des contrôles fiscaux vient de la même composition (P53)", () => {
  it("le dossier de démonstration garde son IS dû et son crédit, vus par les contrôles", () => {
    resetDB();
    seedDatabase();
    const db = getDB();
    const company = db.companies[0];
    const summary = fiscalChecksPourDossier({
      company: { id: company.id, name: company.name, tvaPeriodicity: company.tvaPeriodicity },
      entries: db.entries.filter((e) => e.companyId === company.id),
      accounts: db.accounts,
      declarations: db.taxDeclarations.filter((d) => d.companyId === company.id),
      taxAdjustments: db.taxAdjustments.filter((a) => a.companyId === company.id),
      tvaRate: db.taxRules.find((r) => r.code === "TVA")?.rate ?? 18,
      exercise: EXERCICE,
    });
    const rows = trialBalance(db.entries.filter((e) => e.companyId === company.id), db.accounts)
      .filter((r) => Number(String(r.code).slice(0, 1)) >= 1)
      .map((r) => ({ code: r.code, label: r.label, debit: r.debit, credit: r.credit }));
    const liq = liquidationDossier(rows, {
      exercise: EXERCICE,
      declarations: db.taxDeclarations.filter((d) => d.companyId === company.id),
      taxAdjustments: db.taxAdjustments.filter((a) => a.companyId === company.id),
    });
    // Chiffres de référence du dossier de démonstration : impôt dû 201 900, crédit 318 100.
    expect(liq.impotDu).toBe(201_900);
    expect(liq.creditReporte).toBe(318_100);
    // Les contrôles « liasse vs IS » ne portent pas sur l'impôt dû ici (aucune
    // déclaration IS dans le seed) : le constat est informatif et cite 201900.
    const liasse = summary.checks.find((c) => c.id === "is-liasse")!;
    expect(liasse.status).toBe("info");
    expect(liasse.detail).toContain("201900");
  });
});
