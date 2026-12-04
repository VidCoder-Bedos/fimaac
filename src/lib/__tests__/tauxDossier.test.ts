import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  TAUX_TVA_HYPOTHESE,
  phraseTaux,
  tauxTvaDeEntreprise,
  tauxTvaDuDossier,
} from "../tauxDossier";
import { runFiscalChecks } from "../fiscalCoherence";
import type { TaxRuleRef } from "../types";

const lire = (p: string) => readFileSync(p, "utf8");

const tva = (over: Partial<TaxRuleRef> = {}): TaxRuleRef => ({
  id: "rule-tva",
  code: "TVA",
  name: "TVA — taux normal",
  rate: 18,
  base: "excl_tax",
  country: "TG",
  source: "OTR",
  version: "2026",
  verified: false,
  effectiveFrom: "2026-01-01",
  ...over,
});

const standard = { regime: "rs" as const, category: undefined };

/**
 * P182 — le cabinet rejoue la règle du dossier, pas la première trouvée.
 *
 * `Financials.tsx` composait un seul taux : `find(r => r.code === "TVA")?.rate`.
 * Mesuré avec une règle versionnée à 20 % au 2027-01-01 : le dossier 2027 valait
 * 20 %, le cabinet 18 % — donc un écart annoncé sur des déclarations justes.
 */
describe("P182 — le taux de TVA d'un dossier", () => {
  it("suit la date : 18 % en 2026, 20 % en 2027", () => {
    const rules = [tva(), tva({ id: "rule-tva-2027", rate: 20, effectiveFrom: "2027-01-01", verified: true })];
    expect(tauxTvaDuDossier(rules, standard, "2026").taux).toBe(18);
    const an2027 = tauxTvaDuDossier(rules, standard, "2027");
    expect(an2027.taux).toBe(20);
    expect(an2027.regleId).toBe("rule-tva-2027");
    expect(an2027.dateEffet).toBe("2027-01-01");
    expect(an2027.verifie).toBe(true);
  });

  it("suit le régime : une règle réservée aux exonérés ne s'applique qu'à eux", () => {
    const rules = [
      tva(),
      tva({ id: "rule-tva-exo", rate: 0, regimes: ["exempt"], effectiveFrom: "2026-01-01" }),
    ];
    expect(tauxTvaDuDossier(rules, { regime: "exempt" }, "2026").taux).toBe(0);
    expect(tauxTvaDuDossier(rules, standard, "2026").taux).toBe(18);
  });

  it("suit les bornes d'un exercice décalé", () => {
    const rules = [tva(), tva({ id: "rule-tva-2027", rate: 20, effectiveFrom: "2027-01-01" })];
    // Exercice 1er juillet 2026 → 30 juin 2027 : la règle de janvier y entre.
    expect(tauxTvaDuDossier(rules, standard, "2026", "2026-06-30").taux).toBe(18);
    expect(tauxTvaDuDossier(rules, standard, "2026", "2027-06-30").taux).toBe(20);
  });

  it("une règle qui ne vaut pas encore est retenue en indicatif, et le dit", () => {
    const rules = [tva({ id: "rule-tva-2028", rate: 22, effectiveFrom: "2028-01-01" })];
    const t = tauxTvaDuDossier(rules, standard, "2026");
    // La P172 retient la règle la plus proche pour ne pas rendre un dossier muet…
    expect(t.regleId).toBe("rule-tva-2028");
    // …mais le taux reste annoncé comme indicatif : il n'est pas en vigueur.
    expect(t.indicatif).toBe(true);
    expect(phraseTaux(t)).toContain("montant indicatif");
  });

  it("sans aucune règle, c'est une hypothèse — et elle se nomme", () => {
    const t = tauxTvaDuDossier([], standard, "2026");
    expect(t).toEqual({ taux: TAUX_TVA_HYPOTHESE, verifie: false, indicatif: true });
    expect(phraseTaux(t)).toBe("18 % (aucune règle TVA : hypothèse de travail)");
  });

  it("la phrase dit la règle, sa date et sa vérification", () => {
    expect(phraseTaux({ taux: 20, regleId: "r", dateEffet: "2027-01-01", verifie: true, indicatif: false }))
      .toBe("20 % (règle du 2027-01-01, vérifiée)");
    expect(phraseTaux({ taux: 18, regleId: "r", dateEffet: "2026-01-01", verifie: false, indicatif: false }))
      .toBe("18 % (règle du 2026-01-01, non vérifiée)");
    expect(phraseTaux({ taux: 9, regleId: "r", verifie: false, indicatif: false })).toBe("9 % (règle sans date, non vérifiée)");
  });

  it("depuis une entreprise : régime et catégorie déclarés", () => {
    const rules = [tva(), tva({ id: "rule-tva-exo", rate: 0, regimes: ["exempt"] })];
    const exo = tauxTvaDeEntreprise(rules, { taxRegime: "exempt" }, "2026");
    expect(exo.taux).toBe(0);
  });

  it("un écart de TVA dit avec quel taux il a été calculé", () => {
    const base = {
      year: 2026,
      bornes: { startDate: "2026-01-01", endDate: "2026-12-31" },
      entries: [],
      accounts: [],
      taxAdjustments: [],
      declarations: [{
        taxCode: "TVA",
        periodLabel: "janvier 2026",
        base: 1_000_000,
        amount: 200_000,
        breakdown: [],
      }],
    };
    const avec20 = runFiscalChecks({ ...base, tvaRate: 20, tvaRateLibelle: "20 % (règle du 2027-01-01, vérifiée)" } as never);
    const avec18 = runFiscalChecks({ ...base, tvaRate: 18, tvaRateLibelle: "18 % (règle du 2026-01-01, non vérifiée)" } as never);
    const c20 = avec20.find((c) => c.id === "tva-somme")!;
    const c18 = avec18.find((c) => c.id === "tva-somme")!;
    expect(c20.detail).toContain("20 % (règle du 2027-01-01, vérifiée)");
    expect(c18.detail).toContain("18 % (règle du 2026-01-01, non vérifiée)");
    // Même déclaration, deux taux : les deux contrôles ne peuvent pas dire la même chose.
    expect(c20.detail).not.toBe(c18.detail);
  });

  it("le cabinet ne prend plus la première règle venue", () => {
    const page = lire("src/pages/Financials.tsx");
    expect(page).toContain("tauxTvaDeEntreprise(db.taxRules, c, exercice");
    expect(page).toContain("tvaRate: taux.taux");
    expect(page).toContain("tvaRateLibelle: phraseTaux(taux)");
    expect(page).not.toContain('db.taxRules.find((r) => r.code === "TVA")?.rate ?? 18');
  });

  it("le dossier aussi nomme son taux", () => {
    expect(lire("src/pages/Tax.tsx")).toContain("tvaRateLibelle: phraseTaux({");
  });
});
