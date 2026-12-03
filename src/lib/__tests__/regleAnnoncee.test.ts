/**
 * P154 — La règle qui calcule est celle qui est annoncée.
 *
 * Constat mesuré avant d'écrire : l'écran Fiscalité annonçait une règle
 * (`resolveTaxRule` : portée du régime, catégorie déclarée, version), mais les
 * montants venaient de `computeTax`, qui prenait **la première règle du tableau
 * portant le code**. Deux conséquences :
 *   — un dossier dont la catégorie avait sa propre règle voyait « règle propre à
 *     la catégorie PME » au-dessus d'un IS calculé au taux générique ;
 *   — une règle versionnée pour un exercice futur calculait l'exercice en cours,
 *     et la version la plus ancienne du tableau gagnait sur la plus récente.
 *
 * Décision : le calcul reçoit la règle résolue (`rule`), et la résolution écarte
 * les versions postérieures à l'exercice au lieu de les laisser passer.
 */
import { describe, expect, it, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { JournalEntry, TaxRuleRef } from "../types";
import { resolveTaxRule, profileOfCompany } from "../taxRegime";
import { computeTax } from "../tax";
import { getDB, resetDB, mutate } from "../store";
import { ensureFiscalYear, generateIsDeclaration, setCompanyTaxProfile } from "../actions";

const YEAR = new Date().getFullYear();
const sleep = (ms = 150) => new Promise((r) => setTimeout(r, ms));

const rule = (o: Partial<TaxRuleRef>): TaxRuleRef => ({
  id: "r", code: "IS", name: "IS", rate: 27, base: "amount", country: "TG",
  source: "CGI — OTR", version: String(YEAR), verified: false, ...o,
});

/** Une vente au comptant : chiffre d'affaires et résultat positifs. */
const vente = (montant: number): JournalEntry[] => [{
  id: "e1", companyId: "c1", fiscalYearId: "fy", periodId: "p", journalId: "j",
  number: "VTE-1", date: `${YEAR}-01-20`, label: "Vente", reference: "FAC-1",
  status: "validated", createdAt: `${YEAR}-01-20T00:00:00Z`, updatedAt: `${YEAR}-01-20T00:00:00Z`,
  lines: [
    { id: "l1", accountId: "521", label: "Banque", debit: montant, credit: 0, taxCode: null, thirdPartyId: null, analytic: null },
    { id: "l2", accountId: "706", label: "Prestations", debit: 0, credit: montant, taxCode: null, thirdPartyId: null, analytic: null },
  ],
} as JournalEntry];

describe("P154 — la règle annoncée est celle qui calcule", () => {
  it("la démonstration annonce et calcule la règle de l'exercice", () => {
    resetDB();
    const db = getDB();
    const scope = resolveTaxRule(db.taxRules, "TVA", profileOfCompany(db.companies[0]), YEAR);
    expect(scope.rule?.id).toBe("rule-tva");
    expect(scope.rule?.version).toBe(String(YEAR));
    expect(scope.versionsEcartees).toEqual([]);
    // Et le calcul porte bien cette règle-là, pas une autre du registre.
    const res = computeTax("TVA", vente(1_000_000), db.taxRules, { rule: scope.rule! })!;
    expect(res.rule.id).toBe("rule-tva");
    expect(res.rule.rate).toBe(scope.rule!.rate);
  });

  it("le montant suit la règle annoncée, pas la première du tableau", () => {
    const rules = [
      rule({ id: "g", rate: 27 }),
      rule({ id: "pme", rate: 25, categories: ["PME"] }),
    ];
    const scope = resolveTaxRule(rules, "IS", { regime: "ri", category: "PME" }, YEAR);
    expect(scope.rule?.id).toBe("pme"); // annoncé

    const annonce = computeTax("IS", vente(1_000_000), rules, { rule: scope.rule! })!;
    const parDefaut = computeTax("IS", vente(1_000_000), rules)!; // l'ancien chemin
    expect(annonce.rule.rate).toBe(25);
    expect(parDefaut.rule.rate).toBe(27);
    expect(annonce.montant).toBeLessThan(parDefaut.montant);
  });

  it("applique la version de l'exercice, pas la première versionnée", () => {
    const rules = [
      rule({ id: "v2025", rate: 20, version: String(YEAR - 1) }),
      rule({ id: "v2026", rate: 30, version: String(YEAR) }),
    ];
    const cetteAnnee = resolveTaxRule(rules, "IS", { regime: "ri" }, YEAR);
    expect(cetteAnnee.rule?.id).toBe("v2026");
    expect(cetteAnnee.versionsEcartees).toEqual([]);

    const anDernier = resolveTaxRule(rules, "IS", { regime: "ri" }, YEAR - 1);
    expect(anDernier.rule?.id).toBe("v2025");
    expect(anDernier.versionsEcartees).toEqual([String(YEAR)]);

    // La version la plus récente applicable l'emporte, pas la dernière du tableau.
    const trois = [...rules, rule({ id: "v2027", rate: 35, version: String(YEAR + 1) })];
    expect(resolveTaxRule(trois, "IS", { regime: "ri" }, YEAR).rule?.id).toBe("v2026");
    expect(resolveTaxRule(trois, "IS", { regime: "ri" }, YEAR).versionsEcartees).toEqual([String(YEAR + 1)]);
  });

  it("un registre en avance sur l'exercice le dit au lieu de faire passer la version pour acquise", () => {
    const rules = [
      rule({ id: "v2027", rate: 35, version: String(YEAR + 1) }),
      rule({ id: "v2028", rate: 35, version: String(YEAR + 2) }),
    ];
    const scope = resolveTaxRule(rules, "IS", { regime: "ri" }, YEAR);
    // La plus ancienne est retenue, mais annoncée comme postérieure : calculable,
    // jamais présentée comme la règle de l'exercice.
    expect(scope.rule?.id).toBe("v2027");
    expect(scope.shouldCompute).toBe(true);
    expect(scope.indicativeOnly).toBe(true);
    expect(scope.message).toContain("postérieure");
    expect(scope.message).toContain(String(YEAR));
    expect(scope.versionsEcartees).toEqual([String(YEAR + 2)]);
  });

  it("une version unique reste appliquée — écarter la seule règle bloquerait un exercice antérieur", () => {
    const scope = resolveTaxRule([rule({ id: "seule", version: String(YEAR + 1) })], "IS", { regime: "ri" }, YEAR);
    expect(scope.rule?.id).toBe("seule");
    expect(scope.shouldCompute).toBe(true);
    expect(scope.versionsEcartees).toEqual([]);
  });

  it("une version non datée reste applicable (règles historiques du registre)", () => {
    const rules = [rule({ id: "historique", rate: 27, version: "1" })];
    const scope = resolveTaxRule(rules, "IS", { regime: "ri" }, YEAR);
    expect(scope.rule?.id).toBe("historique");
    expect(scope.shouldCompute).toBe(true);
    expect(scope.versionsEcartees).toEqual([]);
  });
});

describe("P154 — la déclaration porte le taux de la règle annoncée", () => {
  beforeEach(() => {
    resetDB();
  });

  it("IS : le taux générique d'abord, celui de la catégorie déclarée ensuite", async () => {
    const companyId = getDB().companies[0].id;
    // Un résultat positif franc : sans lui, le minimum de perception masque le
    // taux et la preuve ne prouverait rien.
    ensureFiscalYear(companyId, YEAR);
    await sleep();
    const etat = getDB();
    const fy = etat.fiscalYears.filter((f) => f.companyId === companyId && f.startDate.startsWith(String(YEAR))).at(-1)!;
    const period = etat.periods.find((p) => p.fiscalYearId === fy.id)!;
    const journal = etat.journals.find((j) => j.companyId === companyId)!;
    mutate((st) => {
      st.entries.push({
        id: `e-vente-p154`, companyId, fiscalYearId: fy.id, periodId: period.id,
        journalId: journal.id, number: "VTE-P154", date: `${YEAR}-02-10`,
        label: "Vente P154", reference: "FAC-P154", status: "validated",
        createdAt: `${YEAR}-02-10T00:00:00Z`, updatedAt: `${YEAR}-02-10T00:00:00Z`,
        lines: [
          { id: "l1", accountId: "521", label: "Banque", debit: 10_000_000, credit: 0, taxCode: null, thirdPartyId: null, analytic: null },
          { id: "l2", accountId: "706", label: "Prestations de services", debit: 0, credit: 10_000_000, taxCode: null, thirdPartyId: null, analytic: null },
        ],
      } as JournalEntry);
    });
    await sleep();
    const premier = generateIsDeclaration(companyId, String(YEAR));
    expect(premier.ok).toBe(true);
    await sleep();
    const declarationsIs = () => getDB().taxDeclarations.filter((d) => d.taxCode === "IS");
    const impôtAuTaux = (declaration: { breakdown: { label: string; amount: number }[] }, taux: number) =>
      declaration.breakdown.find((b) => b.label.includes(`au taux de ${taux} %`))!.amount;
    expect(impôtAuTaux(declarationsIs().at(-1)!, 27)).toBeGreaterThan(0);

    // Une règle propre à la catégorie, ajoutée **après** la règle générique :
    // l'ordre du tableau ne doit pas décider, la catégorie déclarée décide.
    mutate((s) => {
      s.taxRules.push({
        id: "rule-is-pme", code: "IS", name: "IS — PME", rate: 20, base: "amount", country: "TG",
        source: "CGI — OTR", version: String(YEAR), verified: false, categories: ["PME"],
      });
    });
    expect(setCompanyTaxProfile(companyId, { taxRegime: "ri", taxCategory: "PME" }).ok).toBe(true);
    await sleep();

    const impôtGeneral = impôtAuTaux(declarationsIs().at(-1)!, 27);
    const second = generateIsDeclaration(companyId, String(YEAR));
    expect(second.ok).toBe(true);
    await sleep();
    const declaration = declarationsIs().at(-1)!;
    expect(declaration.breakdown.some((b) => b.label.includes("au taux de 20 %"))).toBe(true);
    expect(declaration.breakdown.some((b) => b.label.includes("au taux de 27 %"))).toBe(false);
    // Le montant déclaré est bien celui du taux de la catégorie, pas du taux générique.
    expect(impôtAuTaux(declaration, 20)).toBeGreaterThan(0);
    expect(impôtAuTaux(declaration, 20)).toBeLessThan(impôtGeneral);
  });
});

describe("P154 — garde de source : aucun calcul fiscal sans règle annoncée", () => {
  const lire = (chemin: string) => readFileSync(resolve(process.cwd(), chemin), "utf8");

  /** Rend la liste des arguments de chaque appel `computeTax(` du fichier. */
  const appels = (source: string): string[] => {
    const out: string[] = [];
    let i = source.indexOf("computeTax(");
    while (i >= 0) {
      let depth = 0;
      let j = i + "computeTax".length;
      const start = j;
      for (; j < source.length; j++) {
        if (source[j] === "(") depth++;
        else if (source[j] === ")") { depth--; if (depth === 0) break; }
      }
      out.push(source.slice(start, j + 1));
      i = source.indexOf("computeTax(", j);
    }
    return out;
  };

  it("chaque appel du moteur transmet la règle résolue", () => {
    for (const fichier of ["src/lib/actions.ts", "src/pages/Tax.tsx"]) {
      const liste = appels(lire(fichier));
      expect(liste.length).toBeGreaterThan(0);
      for (const args of liste) {
        // `rule` transmise nommément (`rule: …`) ou en raccourci (`{ rule }`).
        expect(args, `${fichier} : appel sans règle annoncée → ${args.slice(0, 80)}`).toMatch(/\brule\s*[:,}]/);
      }
    }
  });
});
