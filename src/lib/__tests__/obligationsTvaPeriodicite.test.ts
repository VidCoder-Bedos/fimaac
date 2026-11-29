/**
 * P49 — le calendrier suit la périodicité TVA du dossier.
 *
 * La P48 a rendu la périodicité déclarative ; le calendrier, lui, continuait de
 * servir les douze échéances du catalogue à tout le monde. Un dossier trimestriel
 * voyait donc onze échéances TVA qui n'existent pas.
 */
import { describe, expect, it } from "vitest";
import {
  adaptObligationTva,
  generateObligationInstances,
  determineApplicableObligations,
  computeQuarterlyDueDate,
  type TvaPeriodiciteDossier,
} from "../obligations";
import type { CompanyProfile } from "../regulatory-extensions";
import { resolveTvaPeriode } from "../actions";

const profile = (o: Partial<CompanyProfile> = {}): CompanyProfile => ({
  legalForm: "SARL",
  taxRegime: "ri",
  vatPayer: true,
  hasEmployees: true,
  sector: "commerce",
  capital: 10_000_000,
  ...o,
});

const YEAR = 2026;
const gen = (tvaPeriodicite: TvaPeriodiciteDossier, p: CompanyProfile = profile()) =>
  generateObligationInstances("c1", "Test", p, {
    from: `${YEAR}-01-01`,
    until: `${YEAR}-12-31`,
    today: `${YEAR}-11-28`,
    tvaPeriodicite,
  });

const tvaOnly = (list: ReturnType<typeof gen>) => list.filter((i) => i.obligationCode.startsWith("TVA"));

describe("adaptObligationTva — le catalogue reste la règle, le dossier décide", () => {
  it("ne touche que les obligations TVA", () => {
    const { applicable } = determineApplicableObligations(profile());
    const cnss = applicable.find((o) => o.code === "CNSS_MENSUELLE")!;
    const tva = applicable.find((o) => o.code === "TVA_MENSUELLE")!;

    const cnssAdapte = adaptObligationTva(cnss, "trimestrielle");
    const tvaAdapte = adaptObligationTva(tva, "trimestrielle");

    expect(cnssAdapte.periodicity).toBe("monthly");
    expect(cnssAdapte.name).toBe(cnss.name);
    expect(tvaAdapte.periodicity).toBe("quarterly");
    expect(tvaAdapte.name).toBe("Déclaration TVA trimestrielle");
    expect(tvaAdapte.description).toContain("trimestrielle");
    // La définition d'origine n'est jamais modifiée sur place.
    expect(tva.periodicity).toBe("monthly");
  });

  it("laisse le catalogue intact quand le dossier est mensuel", () => {
    const { applicable } = determineApplicableObligations(profile());
    const tva = applicable.find((o) => o.code === "TVA_MENSUELLE")!;
    expect(adaptObligationTva(tva, "mensuelle")).toBe(tva);
  });
});

describe("le calendrier TVA d'un dossier trimestriel", () => {
  it("ne sert plus douze échéances mensuelles", () => {
    const trimestriel = tvaOnly(gen("trimestrielle"));
    const mensuel = tvaOnly(gen("mensuelle"));
    expect(mensuel.length).toBeGreaterThanOrEqual(20);
    // Deux obligations TVA (déclaration et autoliquidation) × 4 trimestres.
    expect(trimestriel).toHaveLength(8);
    expect(trimestriel.every((i) => /^T[1-4] \d{4}$/.test(i.periodLabel))).toBe(true);
  });

  it("porte les échéances légales du trimestre, jours ouvrés compris", () => {
    const decl = tvaOnly(gen("trimestrielle")).filter((i) => i.obligationCode === "TVA_MENSUELLE");
    expect(decl.map((i) => i.periodLabel)).toEqual(["T4 2025", "T1 2026", "T2 2026", "T3 2026"]);
    // 15/01, 15/04, 15/07, 15/10 : toutes ouvrées en 2026.
    expect(decl.map((i) => i.dueDate)).toEqual([
      "2026-01-15", "2026-04-15", "2026-07-15", "2026-10-15",
    ]);
    for (const item of decl) {
      const [label, year] = [item.periodLabel, Number(item.periodLabel.slice(2))];
      expect(item.dueDate).toBe(computeQuarterlyDueDate(year, Number(label.slice(1, 2)) as 1 | 2 | 3 | 4));
    }
  });

  it("nomme l'obligation « trimestrielle » et ne laisse aucun libellé mensuel", () => {
    const list = tvaOnly(gen("trimestrielle"));
    expect(list.some((i) => i.obligationName === "Déclaration TVA trimestrielle")).toBe(true);
    expect(list.some((i) => /mensuelle/i.test(i.obligationName))).toBe(false);
  });

  it("garde les autres obligations à leur rythme", () => {
    const avec = gen("trimestrielle").filter((i) => i.obligationCode === "CNSS_MENSUELLE").length;
    const sans = gen("mensuelle").filter((i) => i.obligationCode === "CNSS_MENSUELLE").length;
    expect(avec).toBe(sans);
    expect(avec).toBeGreaterThan(0);
  });

  it("couvre l'année sans doublon d'identifiant", () => {
    const trimestriel = tvaOnly(gen("trimestrielle"));
    expect(new Set(trimestriel.map((i) => i.id)).size).toBe(trimestriel.length);
    const dues = trimestriel.map((i) => i.dueDate);
    expect(dues).toEqual([...dues].sort());
  });

  it("s'accorde avec la déclaration : même libellé, même échéance", () => {
    const list = tvaOnly(gen("trimestrielle"));
    for (const quarter of [1, 2, 3] as const) {
      const resolved = resolveTvaPeriode("trimestrielle", { year: YEAR, quarter });
      const instance = list.find((i) => i.periodLabel === resolved.label)!;
      expect(instance).toBeTruthy();
      expect(instance.dueDate).toBe(resolved.dueDate);
    }
    // T4 2025 : la période précédente de T1 2026, échéance début janvier.
    const t4 = resolveTvaPeriode("trimestrielle", { year: YEAR - 1, quarter: 4 });
    expect(list.find((i) => i.periodLabel === "T4 2025")!.dueDate).toBe(t4.dueDate);
  });
});

describe("les dossiers non assujettis ne changent pas", () => {
  it("n'affiche aucune TVA pour un dossier non assujetti, quelle que soit la périodicité", () => {
    const p = profile({ vatPayer: false });
    expect(tvaOnly(gen("mensuelle", p))).toHaveLength(0);
    expect(tvaOnly(gen("trimestrielle", p))).toHaveLength(0);
  });
});
