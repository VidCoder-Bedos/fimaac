/**
 * P44 — la liquidation entre dans la liasse : lignes calculées **et** feuille
 * réellement présente dans le classeur exporté.
 */
import { describe, expect, it } from "vitest";
import { buildLiasseLiquidation, balanceToMoves } from "../liasseLiquidation";
import { buildLiasseWorkbook, buildStatements, runChecks, type BalanceRow } from "../liasse";

/** Balance de démonstration équilibrée : CA 20 190 000, charges 20 669 805, acompte 441 de 520 000. */
const DEMO: BalanceRow[] = [
  { code: "101", label: "Capital", debit: 0, credit: 20_000_000 },
  { code: "401", label: "Fournisseurs", debit: 0, credit: 6_999_805 },
  { code: "441", label: "État, impôt sur les bénéfices", debit: 520_000, credit: 0 },
  { code: "521", label: "Banque", debit: 26_000_000, credit: 0 },
  { code: "601", label: "Achats", debit: 20_669_805, credit: 0 },
  { code: "701", label: "Ventes", debit: 0, credit: 20_190_000 },
];

const INFO = { name: "Démo SARL", nif: "1000001", rccm: "TG-LOM-2020", form: "SARL", exercise: "2026", currency: "FCFA (XOF)" };

describe("buildLiasseLiquidation — la liasse dit son impôt", () => {
  it("lit le CA aux comptes 70 et les acomptes au débit du 441", () => {
    const liq = buildLiasseLiquidation(DEMO);
    expect(liq.available).toBe(true);
    expect(liq.chiffreAffaires).toBe(20_190_000);
    expect(liq.acomptes).toBe(520_000);
    // Charges − produits : le résultat de la balance est une perte de 479 805.
    expect(liq.resultatComptable).toBe(-479_805);
    expect(liq.minimumPerception).toBe(201_900);
    expect(liq.impotCalcule).toBe(0);
    expect(liq.impotDu).toBe(201_900);
    expect(liq.resteAPayer).toBe(0);
    expect(liq.creditReporte).toBe(318_100);
  });

  it("expose une ligne par cellule, référencée comme le classeur GUDEF", () => {
    const liq = buildLiasseLiquidation(DEMO);
    const refs = liq.lines.map((l) => l.ref);
    for (const ref of ["CA", "RC", "D51", "H12", "H14", "H15", "H18", "H20", "H29", "H30"]) {
      expect(refs).toContain(ref);
    }
    expect(liq.lines.find((l) => l.ref === "H15")?.amount).toBe(201_900);
    expect(liq.lines.find((l) => l.ref === "H30")?.amount).toBe(318_100);
  });

  it("impute le crédit d'impôt de l'exercice précédent au lieu de le perdre", () => {
    const liq = buildLiasseLiquidation(DEMO, { creditAnterieur: 318_100 });
    expect(liq.creditAnterieur).toBe(318_100);
    expect(liq.resteAPayer).toBe(0);
    // Impôt dû couvert : le crédit restant est encore reportable.
    expect(liq.creditReporte).toBe(636_200);
    expect(liq.lines.find((l) => l.ref === "H20")?.amount).toBe(318_100);
  });

  it("applique les réintégrations et déductions saisies", () => {
    const sans = buildLiasseLiquidation(DEMO);
    const avec = buildLiasseLiquidation(DEMO, { adjustments: { reintegrations: 700_000, deductions: 0 } });
    // −479 805 + 700 000 = 220 195 → arrondi 220 000 → 27 % = 59 400.
    expect(avec.resultatFiscal).toBe(220_000);
    expect(avec.impotCalcule).toBe(59_400);
    expect(avec.impotDu).toBe(201_900); // le minimum de perception reste supérieur
    expect(avec.lines.find((l) => l.ref === "D49")?.amount).toBe(700_000);
    expect(avec.resultatFiscal).not.toBe(sans.resultatFiscal);
  });

  it("reprend le résultat de la liasse quand il est transmis", () => {
    const stmt = buildStatements(DEMO);
    const liq = buildLiasseLiquidation(DEMO, { resultatComptable: stmt.result.resultat });
    expect(liq.resultatComptable).toBe(Math.round(stmt.result.resultat));
    expect(liq.lines.find((l) => l.ref === "RC")?.note).toContain("liasse");
  });

  it("refuse d'inventer une liquidation sans balance", () => {
    const liq = buildLiasseLiquidation([]);
    expect(liq.available).toBe(false);
    expect(liq.reason).toContain("Aucune balance");
    expect(liq.impotDu).toBe(0);
    expect(liq.lines).toHaveLength(0);
  });

  it("agrège les comptes répétés de la balance", () => {
    const moves = balanceToMoves([
      { code: "441", label: "État", debit: 300_000, credit: 0 },
      { code: "441", label: "État", debit: 220_000, credit: 0 },
    ]);
    expect(moves.get("441")).toEqual({ debit: 520_000, credit: 0 });
  });
});

describe("feuille « Liquidation » du classeur exporté", () => {
  it("existe, porte les montants et se contrôle", async () => {
    const checks = runChecks(buildStatements(DEMO));
    const wb = await buildLiasseWorkbook(INFO, [], DEMO, checks, { liquidation: { creditAnterieur: 318_100 } });
    const ws = wb.getWorksheet("Liquidation");
    expect(ws).toBeTruthy();

    const cells = new Map<string, number>();
    ws!.eachRow((row) => {
      const ref = String(row.getCell(1).value ?? "");
      const amount = row.getCell(3).value;
      if (ref && typeof amount === "number") cells.set(ref, amount);
    });
    expect(cells.get("CA")).toBe(20_190_000);
    expect(cells.get("H15")).toBe(201_900);
    expect(cells.get("H20")).toBe(318_100);
    expect(cells.get("H29")).toBe(0);
    expect(cells.get("H30")).toBe(636_200);

    // Les deux contrôles de la feuille doivent tomber à zéro.
    const zeros: number[] = [];
    ws!.eachRow((row) => {
      if (String(row.getCell(2).value ?? "").startsWith("Contrôle")) zeros.push(Number(row.getCell(3).value));
    });
    expect(zeros).toHaveLength(2);
    expect(zeros).toEqual([0, 0]);
  });

  it("écrit le refus au lieu d'une feuille vide quand la balance manque", async () => {
    const wb = await buildLiasseWorkbook(INFO, [], [], []);
    const ws = wb.getWorksheet("Liquidation");
    expect(ws).toBeTruthy();
    const labels: string[] = [];
    ws!.eachRow((row) => labels.push(String(row.getCell(2).value ?? "")));
    expect(labels.some((l) => l.includes("Aucune balance"))).toBe(true);
  });

  it("laisse les autres feuilles intactes", async () => {
    const checks = runChecks(buildStatements(DEMO));
    const wb = await buildLiasseWorkbook(INFO, [], DEMO, checks);
    expect(wb.getWorksheet("Bilan")).toBeTruthy();
    expect(wb.getWorksheet("TAFIRE")).toBeTruthy();
    expect(wb.getWorksheet("Notes annexes")).toBeTruthy();
    expect(wb.getWorksheet("Contrôles cohérence")).toBeTruthy();
  });
});
