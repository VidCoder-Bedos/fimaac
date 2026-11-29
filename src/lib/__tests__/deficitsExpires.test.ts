/**
 * P63 — Un déficit fiscal ne se reporte pas éternellement.
 *
 * `deficitsReportablesAt` additionnait tous les déficits antérieurs sans limite
 * de temps : un déficit de 2015 s'imputait encore sur 2026, donc l'impôt sortait
 * trop bas — et, quand bien même on l'aurait borné, la perte restait muette.
 * Ici : la fenêtre de report est appliquée **pendant** le chaînage (un bénéfice
 * ne consomme pas un déficit déjà expiré), et ce qui est perdu est nommé.
 */
import { describe, expect, it } from "vitest";
import {
  REPORT_DEFICIT_ANNEES_DEFAUT,
  analyserDeficitsReportables,
  deficitsReportablesAt,
} from "../fiscalite";
import { runFiscalChecks } from "../fiscalCoherence";

const isDecl = (year: number, resultatFiscal: number) => ({
  taxCode: "IS",
  periodLabel: `Exercice ${year}`,
  base: Math.max(0, resultatFiscal),
  amount: 0,
  resultatFiscal,
});

describe("P63 — fenêtre de report des déficits", () => {
  it("expire un déficit né il y a plus de N ans, et le dit", () => {
    const r = analyserDeficitsReportables([isDecl(2019, -1_000_000)], "2025");
    expect(r.exercice).toBe(2025);
    expect(r.limiteAnnees).toBe(5);
    expect(r.total).toBe(0);
    expect(r.expire).toBe(1_000_000);
    expect(r.detail[0]).toMatchObject({ annee: 2019, montant: 1_000_000, restant: 0, derniereAnnee: 2024, expire: true });
  });

  it("borne incluse : la dernière année d'imputation est encore bonne", () => {
    const r = analyserDeficitsReportables([isDecl(2019, -1_000_000)], "2024");
    expect(r.total).toBe(1_000_000);
    expect(r.expire).toBe(0);
    expect(r.detail[0].expire).toBe(false);
  });

  it("limite à null : aucun déficit n'expire (comportement historique, rendu explicite)", () => {
    const r = analyserDeficitsReportables([isDecl(2015, -700_000)], "2026", { limiteAnnees: null });
    expect(r.limiteAnnees).toBeNull();
    expect(r.total).toBe(700_000);
    expect(r.expire).toBe(0);
  });

  it("un bénéfice consomme le plus ancien, mais seulement dans sa fenêtre", () => {
    // Déficit 2019, bénéfice 2021 : l'imputation de 2021 était légitime.
    const r = analyserDeficitsReportables([isDecl(2019, -1_000_000), isDecl(2021, 400_000)], "2025");
    expect(r.detail[0].restant).toBe(0);
    expect(r.expire).toBe(600_000);
    expect(r.total).toBe(0);
  });

  it("un bénéfice postérieur à l'expiration ne consomme plus rien", () => {
    // Déficit 2019 imputable jusqu'en 2024 ; bénéfice 2025 : rien à consommer.
    const r = analyserDeficitsReportables([isDecl(2019, -1_000_000), isDecl(2025, 900_000)], "2026");
    expect(r.expire).toBe(1_000_000);
    expect(r.total).toBe(0);
    expect(r.detail[0].restant).toBe(0);
  });

  it("sépare ce qui est encore reportable de ce qui est perdu", () => {
    const r = analyserDeficitsReportables([isDecl(2019, -500_000), isDecl(2023, -300_000)], "2025");
    expect(r.total).toBe(300_000);
    expect(r.expire).toBe(500_000);
    expect(r.detail.map((d) => [d.annee, d.restant, d.expire])).toEqual([
      [2019, 0, true],
      [2023, 300_000, false],
    ]);
  });

  it("la limite est paramétrable, et 0 supprime le report", () => {
    const trois = analyserDeficitsReportables([isDecl(2021, -400_000)], "2025", { limiteAnnees: 3 });
    expect(trois.expire).toBe(400_000);
    const cinq = analyserDeficitsReportables([isDecl(2021, -400_000)], "2025", { limiteAnnees: 5 });
    expect(cinq.total).toBe(400_000);
    const zero = analyserDeficitsReportables([isDecl(2024, -400_000)], "2025", { limiteAnnees: 0 });
    expect(zero.total).toBe(0);
    expect(zero.expire).toBe(400_000);
  });

  it("deux déclarations d'une même année se compensent d'abord", () => {
    const r = analyserDeficitsReportables([isDecl(2023, -1_000_000), isDecl(2023, 600_000)], "2024");
    expect(r.detail).toHaveLength(1);
    expect(r.total).toBe(400_000);
  });

  it("deficitsReportablesAt garde sa signature et rend le total borné", () => {
    const list = [isDecl(2019, -500_000), isDecl(2023, -300_000)];
    expect(deficitsReportablesAt(list, "2025")).toBe(300_000);
    expect(deficitsReportablesAt(list, "2025", { limiteAnnees: null })).toBe(800_000);
    expect(deficitsReportablesAt(list, "pas-une-annee")).toBe(0);
  });

  it("la durée par défaut est annoncée comme une valeur de travail", () => {
    expect(REPORT_DEFICIT_ANNEES_DEFAUT).toBe(5);
  });
});

describe("P63 — le contrôle fiscal dit la perte", () => {
  const base = {
    year: "2025",
    bornes: { startDate: "2025-01-01", endDate: "2025-12-31" },
    entries: [],
    tvaRate: 18,
  };

  it("ajoute un contrôle informatif, chiffré, quand un déficit a expiré", () => {
    const checks = runFiscalChecks({
      ...base,
      declarations: [isDecl(2019, -1_000_000), isDecl(2024, 0)],
      accounts: [],
      taxAdjustments: [],
    } as never);
    const c = checks.find((x) => x.id === "deficit-expire");
    expect(c).toBeTruthy();
    expect(c!.status).toBe("info");
    expect(c!.expected).toBe(1_000_000);
    expect(c!.detail).toContain("né en 2019");
    expect(c!.detail).toContain("imputable jusqu'en 2024");
    expect(c!.detail).toContain("à confirmer");
  });

  it("n'ajoute rien quand aucun déficit n'a expiré", () => {
    const checks = runFiscalChecks({
      ...base,
      declarations: [isDecl(2023, -300_000), isDecl(2024, 0)],
      accounts: [],
      taxAdjustments: [],
    } as never);
    expect(checks.find((x) => x.id === "deficit-expire")).toBeUndefined();
  });
});
