import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { expliquerEcartDeficit, fenetreReportDepuisRegles } from "../fenetreDeficit";
import { runCabinetFiscalChecks, runFiscalChecks } from "../fiscalCoherence";
import type { TaxRuleRef } from "../types";

const lire = (p: string) => readFileSync(p, "utf8");

const regleIS = (over: Partial<TaxRuleRef> = {}): TaxRuleRef => ({
  id: "rule-is",
  code: "IS",
  name: "Impôt sur les sociétés",
  rate: 27,
  base: "amount",
  country: "TG",
  source: "CGI",
  version: "2026",
  verified: false,
  effectiveFrom: "2026-01-01",
  reportDeficitAnnees: 1,
  ...over,
});

const isDecl = (year: number, resultatFiscal: number, deficitsReportables?: number) => ({
  taxCode: "IS",
  periodLabel: `Exercice ${year}`,
  base: Math.max(0, resultatFiscal),
  amount: 0,
  resultatFiscal,
  ...(deficitsReportables === undefined ? {} : { deficitsReportables }),
});

const base = {
  year: 2026,
  bornes: { startDate: "2026-01-01", endDate: "2026-12-31" },
  entries: [],
  accounts: [],
  taxAdjustments: [],
  tvaRate: 18,
};

const fenetre1an = () => fenetreReportDepuisRegles([regleIS()], "2026");

/**
 * P181 — un écart de déficit ne se contente pas d'exister, il s'explique.
 *
 * La P180 a branché les quatre lecteurs sur la règle. Restaient deux angles
 * morts, nommés dans son journal : la vue cabinet ne recevait pas les règles, et
 * le contrôle `deficit-chaine` comparait un montant stocké sous une ancienne
 * fenêtre à un recalcul sous la nouvelle — sans dire que l'écart était attendu
 * ni comment le résoudre.
 */
describe("P181 — l'écart de déficit s'explique, et le cabinet lit la règle", () => {
  it("un stocké plus large que la fenêtre : l'écart est attendu, et se résout", () => {
    const e = expliquerEcartDeficit(1_000_000, 0, fenetre1an(), "2026");
    expect(e.attendu).toBe(true);
    expect(e.phrase).toContain("1000000 FCFA de plus que ce que la fenêtre actuelle permet");
    expect(e.phrase).toContain("Régénérer la déclaration IS de 2026");
    expect(e.phrase).toContain("report limité à 1 an (règle IS du 2026-01-01)");
  });

  it("un stocké plus étroit que la fenêtre : un déficit manque, et la phrase le dit", () => {
    const e = expliquerEcartDeficit(0, 400_000, fenetre1an(), "2026");
    expect(e.attendu).toBe(false);
    expect(e.phrase).toContain("400000 FCFA de moins que ce que la fenêtre permet");
    expect(e.phrase).toContain("un déficit n'a pas été transporté");
  });

  it("la phrase parle de la fenêtre par défaut quand il n'y a pas de règle", () => {
    const defaut = fenetreReportDepuisRegles([], "2026");
    const e = expliquerEcartDeficit(900_000, 0, defaut, "2025");
    expect(e.phrase).toContain("valeur par défaut, à confirmer");
    expect(e.phrase).toContain("Régénérer la déclaration IS de 2025");
  });

  it("deficit-chaine explique l'écart dû à la règle, et le laisse en avertissement", () => {
    // La déclaration a été écrite quand le report était plus long.
    const checks = runFiscalChecks({
      ...base,
      declarations: [isDecl(2023, -1_000_000), isDecl(2026, 0, 1_000_000)],
      taxRules: [regleIS()],
    } as never);
    const c = checks.find((x) => x.id === "deficit-chaine")!;
    expect(c.status).toBe("warning");
    expect(c.detail).toContain("de plus que ce que la fenêtre actuelle permet");
    expect(c.detail).toContain("Régénérer la déclaration IS de 2026");
  });

  it("un déficit non transporté reste une anomalie franche", () => {
    const checks = runFiscalChecks({
      ...base,
      declarations: [isDecl(2025, -400_000), isDecl(2026, 0, 0)],
      taxRules: [regleIS({ reportDeficitAnnees: 5 })],
    } as never);
    const c = checks.find((x) => x.id === "deficit-chaine")!;
    expect(c.status).toBe("critical");
    expect(c.detail).toContain("un déficit n'a pas été transporté");
  });

  it("sans écart, la phrase d'explication n'apparaît pas", () => {
    const checks = runFiscalChecks({
      ...base,
      declarations: [isDecl(2025, -400_000), isDecl(2026, 0, 400_000)],
      taxRules: [regleIS({ reportDeficitAnnees: 5 })],
    } as never);
    const c = checks.find((x) => x.id === "deficit-chaine")!;
    expect(c.detail).not.toContain("Régénérer la déclaration");
  });

  it("la vue cabinet lit la fenêtre de la règle, comme le dossier", () => {
    const dossier = (over: Record<string, unknown>) => ({
      company: { id: "c1", name: "Dossier", tvaPeriodicity: "mensuelle" },
      entries: [],
      accounts: [],
      declarations: [isDecl(2023, -1_000_000), isDecl(2026, 0)],
      taxAdjustments: [],
      tvaRate: 18,
      exercise: "2026",
      bornes: { startDate: "2026-01-01", endDate: "2026-12-31" },
      ...over,
    });
    const avecRegle = runCabinetFiscalChecks([dossier({ taxRules: [regleIS()] }) as never]);
    const sansRegle = runCabinetFiscalChecks([dossier({}) as never]);
    expect(avecRegle[0]!.summary.checks.find((c) => c.id === "deficit-expire")).toBeTruthy();
    expect(sansRegle[0]!.summary.checks.find((c) => c.id === "deficit-expire")).toBeUndefined();
  });

  it("l'écran cabinet passe les règles : plus de fenêtre par défaut cachée", () => {
    const page = lire("src/pages/Financials.tsx");
    expect(page).toContain("taxRules: db.taxRules");
    // Une seule occurrence : la vue cabinet, pas un autre écran recopié.
    expect(page.match(/taxRules: db\.taxRules/g)).toHaveLength(1);
  });

  it("les trois écrans qui contrôlent passent tous les règles", () => {
    for (const f of ["src/pages/Tax.tsx", "src/pages/Liasse.tsx", "src/pages/Financials.tsx"]) {
      expect(lire(f)).toContain("taxRules: db.taxRules");
    }
  });
});
