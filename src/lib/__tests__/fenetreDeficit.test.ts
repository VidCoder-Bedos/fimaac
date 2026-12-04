import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fenetreReportDepuisRegles, optionsFenetre, phraseFenetre } from "../fenetreDeficit";
import { runFiscalChecks } from "../fiscalCoherence";
import { liquidationOptionsDossier } from "../liasseLiquidation";
import { REPORT_DEFICIT_ANNEES_DEFAUT, analyserDeficitsReportables } from "../fiscalite";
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
  ...over,
});

const isDecl = (year: number, resultatFiscal: number) => ({
  taxCode: "IS",
  periodLabel: `Exercice ${year}`,
  base: Math.max(0, resultatFiscal),
  amount: 0,
  resultatFiscal,
});

const baseChecks = {
  year: 2026,
  bornes: { startDate: "2026-01-01", endDate: "2026-12-31" },
  entries: [],
  accounts: [],
  taxAdjustments: [],
  tvaRate: 18,
};

/**
 * P180 — une seule fenêtre de report, lue dans la règle.
 *
 * La P178 n'avait branché que la déclaration d'IS. Mesuré avant ce lot : règle
 * à 1 an, déficit né en 2023, exercice 2026 → `runFiscalChecks` ne rendait
 * **aucun** contrôle `deficit-expire`, donc la perte était muette. Ici les
 * quatre lecteurs partagent la même fenêtre, et la phrase dit d'où elle vient.
 */
describe("P180 — la fenêtre de report se lit dans la règle", () => {
  it("sans règle : le repli du code, nommé comme tel", () => {
    const f = fenetreReportDepuisRegles([], "2026");
    expect(f).toEqual({ limiteAnnees: REPORT_DEFICIT_ANNEES_DEFAUT, origine: "defaut" });
    expect(phraseFenetre(f)).toBe(`report limité à ${REPORT_DEFICIT_ANNEES_DEFAUT} ans (valeur par défaut, à confirmer)`);
  });

  it("une règle IS qui porte une durée l'emporte, avec sa date", () => {
    const f = fenetreReportDepuisRegles([regleIS({ reportDeficitAnnees: 1 })], "2026");
    expect(f).toMatchObject({ limiteAnnees: 1, origine: "registre", regleId: "rule-is", dateEffet: "2026-01-01" });
    // Le singulier ne devient pas « 1 ans ».
    expect(phraseFenetre(f)).toBe("report limité à 1 an (règle IS du 2026-01-01)");
  });

  it("une règle IS sans durée ne fait pas mentir la fenêtre", () => {
    const f = fenetreReportDepuisRegles([regleIS({ reportDeficitAnnees: undefined })], "2026");
    expect(f.origine).toBe("defaut");
  });

  it("entre deux versions, la plus récemment datée en vigueur gagne", () => {
    const rules = [
      regleIS({ id: "is-ancienne", effectiveFrom: "2026-01-01", reportDeficitAnnees: 5 }),
      regleIS({ id: "is-nouvelle", effectiveFrom: "2026-07-01", reportDeficitAnnees: 10 }),
    ];
    expect(fenetreReportDepuisRegles(rules, "2026").regleId).toBe("is-nouvelle");
    // Une règle qui ne vaut pas encore pour l'exercice ne compte pas.
    expect(fenetreReportDepuisRegles(rules, "2025")).toEqual({ limiteAnnees: REPORT_DEFICIT_ANNEES_DEFAUT, origine: "defaut" });
  });

  it("une règle TVA ne règle pas le report des déficits", () => {
    const tva = regleIS({ id: "rule-tva", code: "TVA", reportDeficitAnnees: 2 });
    expect(fenetreReportDepuisRegles([tva], "2026").origine).toBe("defaut");
  });

  it("optionsFenetre ne rend qu'une chose : la durée", () => {
    expect(optionsFenetre({ limiteAnnees: 3, origine: "registre" })).toEqual({ limiteAnnees: 3 });
  });

  it("le contrôle deficit-expire lit enfin la règle : la perte redevient visible", () => {
    const checks = runFiscalChecks({
      ...baseChecks,
      declarations: [isDecl(2023, -1_000_000), isDecl(2026, 0)],
      taxRules: [regleIS({ reportDeficitAnnees: 1 })],
    } as never);
    const c = checks.find((x) => x.id === "deficit-expire");
    expect(c).toBeTruthy();
    expect(c!.expected).toBe(1_000_000);
    expect(c!.detail).toContain("report limité à 1 an (règle IS du 2026-01-01)");
    expect(c!.detail).toContain("né en 2023, imputable jusqu'en 2024");
    // Sans la règle, le même dossier ne signale rien : c'est le défaut d'avant.
    const sansRegle = runFiscalChecks({ ...baseChecks, declarations: [isDecl(2023, -1_000_000), isDecl(2026, 0)] } as never);
    expect(sansRegle.find((x) => x.id === "deficit-expire")).toBeUndefined();
  });

  it("un déficit encore dans la fenêtre de la règle n'est pas dit perdu", () => {
    const checks = runFiscalChecks({
      ...baseChecks,
      declarations: [isDecl(2023, -1_000_000), isDecl(2026, 0)],
      taxRules: [regleIS({ reportDeficitAnnees: 7 })],
    } as never);
    expect(checks.find((x) => x.id === "deficit-expire")).toBeUndefined();
    const chaine = checks.find((x) => x.id === "deficit-chaine");
    expect(chaine).toBeTruthy();
  });

  it("le chaînage et la déclaration lisent la même fenêtre", () => {
    const list = [isDecl(2023, -1_000_000), isDecl(2026, 0)];
    const f = fenetreReportDepuisRegles([regleIS({ reportDeficitAnnees: 1 })], "2026");
    const parLaRegle = analyserDeficitsReportables(list, "2026", optionsFenetre(f));
    expect(parLaRegle.limiteAnnees).toBe(1);
    expect(parLaRegle.expire).toBe(1_000_000);
    expect(parLaRegle.total).toBe(0);
  });

  it("la liquidation de la liasse impute sur la fenêtre de la règle", () => {
    const ctx = {
      exercise: "2026",
      declarations: [isDecl(2023, -1_000_000), isDecl(2026, 0)],
      taxAdjustments: [],
    } as never;
    expect(liquidationOptionsDossier(ctx).deficitsReportables).toBe(1_000_000);
    expect(liquidationOptionsDossier({ ...(ctx as object), taxRules: [regleIS({ reportDeficitAnnees: 1 })] } as never).deficitsReportables).toBe(0);
  });

  it("les deux écrans passent les règles : plus de fenêtre par défaut cachée", () => {
    expect(lire("src/pages/Tax.tsx")).toContain("taxRules: db.taxRules");
    expect(lire("src/pages/Liasse.tsx")).toContain("taxRules: db.taxRules");
    expect(lire("src/lib/actions.ts")).toContain("optionsFenetre(fenetreReportDepuisRegles(db.taxRules, exercise))");
    // Le contrôle ne peut plus retomber sur un `an(s)` impersonnel.
    expect(lire("src/lib/fiscalCoherence.ts")).toContain("phraseFenetre(fenetre)");
  });
});
