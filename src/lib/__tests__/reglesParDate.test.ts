import { beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolveTaxRule, type TaxProfile } from "../taxRegime";
import { getDB, resetDB } from "../store";
import { generateTvaDeclaration } from "../actions";
import type { TaxRuleRef } from "../types";

const lire = (p: string) => readFileSync(p, "utf8");
const flush = () => new Promise((r) => setTimeout(r, 150));

const PROFIL: TaxProfile = { regime: "ri", category: undefined } as TaxProfile;

const regle = (o: Partial<TaxRuleRef> & { id: string }): TaxRuleRef => ({
  code: "TVA",
  name: "TVA",
  rate: 18,
  base: "excl_tax",
  country: "TG",
  source: "test",
  version: "2026",
  verified: false,
  ...o,
} as TaxRuleRef);

describe("P172 — une règle fiscale ne vaut qu'à partir de sa date d'effet", () => {
  // Une règle à 18 % en vigueur depuis janvier, une à 9 % à partir du 1er juillet.
  const REGLES = [
    regle({ id: "r18", rate: 18, effectiveFrom: "2026-01-01" }),
    regle({ id: "r9", rate: 9, effectiveFrom: "2026-07-01" }),
  ];

  it("la déclaration de juin se calcule avec la règle en vigueur en juin", () => {
    const res = resolveTaxRule(REGLES, "TVA", PROFIL, 2026, "2026-06-30");
    expect(res.rule?.id).toBe("r18");
    expect(res.message).toContain("Règle en vigueur au 2026-06-30");
    // La règle de juillet est écartée, et son écart est nommé.
    expect(res.message).toContain("version(s) écartée(s) car prenant effet après (2026-07-01)");
    expect(res.versionsEcartees).toContain("2026");
  });

  it("la déclaration de juillet se calcule avec la règle qui prend effet ce jour-là", () => {
    const res = resolveTaxRule(REGLES, "TVA", PROFIL, 2026, "2026-07-31");
    expect(res.rule?.id).toBe("r9");
    expect(res.message).toContain("Règle en vigueur au 2026-07-31");
    expect(res.message).not.toContain("écartée");
  });

  it("le 30 juin, la règle du 1er juillet n'est pas encore en vigueur — le 1er, elle l'est", () => {
    expect(resolveTaxRule(REGLES, "TVA", PROFIL, 2026, "2026-06-30").rule?.id).toBe("r18");
    expect(resolveTaxRule(REGLES, "TVA", PROFIL, 2026, "2026-07-01").rule?.id).toBe("r9");
  });

  it("sans date d'effet dans le registre, rien ne change : c'est le comportement d'avant", () => {
    const sansDate = [regle({ id: "a", rate: 18 }), regle({ id: "b", rate: 9 })];
    const avecDate = resolveTaxRule(sansDate, "TVA", PROFIL, 2026, "2026-06-30");
    const sansParametre = resolveTaxRule(sansDate, "TVA", PROFIL, 2026);
    expect(avecDate.rule?.id).toBe(sansParametre.rule?.id);
    // Et la mention n'apparaît qu'en présence d'une date d'effet transmise.
    expect(sansParametre.message).not.toContain("en vigueur au");
  });

  it("aucune règle encore en vigueur : on retient la plus proche et on le dit", () => {
    const futures = [
      regle({ id: "juil", rate: 9, effectiveFrom: "2026-07-01" }),
      regle({ id: "oct", rate: 7, effectiveFrom: "2026-10-01" }),
    ];
    const res = resolveTaxRule(futures, "TVA", PROFIL, 2026, "2026-02-28");
    expect(res.rule?.id).toBe("juil"); // la plus proche, pas la première du registre
    expect(res.message).toContain("Aucune règle n'est encore en vigueur au 2026-02-28");
    expect(res.indicativeOnly).toBe(true);
  });
});

describe("P172 — le dossier de démonstration et le geste de déclaration", () => {
  beforeEach(() => {
    resetDB();
  });

  it("le registre de la démonstration est daté au 1er janvier : juin vaut toujours 18 %", async () => {
    // P177 — le registre de démonstration porte désormais sa date d'effet ; la
    // datation tombe le 1er janvier de l'exercice, donc aucune période de
    // l'année ne perd sa règle.
    const annee = String(getDB().taxRules[0]!.version);
    for (const r of getDB().taxRules) expect(r.effectiveFrom).toBe(`${annee}-01-01`);
    const res = resolveTaxRule(getDB().taxRules, "TVA", PROFIL, 2026, "2026-06-30");
    expect(res.rule?.rate).toBe(18);
    expect(res.message).not.toContain("écartée");
  });

  it("la déclaration de juillet est calculée avec la règle entrée en vigueur le 1er juillet", async () => {
    const company = getDB().companies[0];
    const declarerJuillet = async () => {
      expect(generateTvaDeclaration(company.id, { year: 2026, month: 6 }).ok).toBe(true);
      await flush();
      return getDB().taxDeclarations.filter((d) => d.taxCode === "TVA").at(-1)!;
    };
    // La TVA due vient des comptes 443/445, pas du taux : ce que la déclaration
    // porte de la règle retenue, c'est sa **source**, recopiée sur chaque ligne.
    const sourceDuCalcul = (d: { breakdown: { label: string; source?: string }[] }) =>
      d.breakdown.find((b) => b.label.startsWith("TVA collectée"))!.source;

    // 1. Sans règle datée : la déclaration nomme la règle générique du registre.
    const juillet18 = await declarerJuillet();
    expect(juillet18.periodLabel.toLowerCase()).toContain("juillet");
    expect(sourceDuCalcul(juillet18)).toContain("OTR");

    // 2. Une règle à 9 % prend effet le 1er juillet : c'est elle qui calcule juillet.
    resetDB();
    getDB().taxRules.push(regle({
      id: "tva-juillet",
      rate: 9,
      source: "Journal officiel du 1er juillet 2026",
      effectiveFrom: "2026-07-01",
    }));
    await flush();
    const juillet9 = await declarerJuillet();
    expect(sourceDuCalcul(juillet9)).toBe("Journal officiel du 1er juillet 2026");
    // Même période, même base : la date d'effet n'a pas déplacé la période.
    expect(juillet9.base).toBe(juillet18.base);

    // 3. Une règle qui ne prend effet qu'en septembre ne calcule pas juillet.
    resetDB();
    getDB().taxRules.push(regle({
      id: "tva-septembre",
      rate: 18,
      source: "Journal officiel du 1er septembre 2026",
      effectiveFrom: "2026-09-01",
    }));
    await flush();
    expect(sourceDuCalcul(await declarerJuillet())).toContain("OTR");
  });

  it("les deux appelants passent la fin de période (gardes de source)", () => {
    const actions = lire("src/lib/actions.ts");
    // TVA : la fin du dernier mois de la période déclarée.
    expect(actions).toContain("new Date(Date.UTC(resolved.year, resolved.months[resolved.months.length - 1] + 1, 0)).toISOString().slice(0, 10)");
    expect(actions).toContain("profileOfCompany(company), resolved.year, finDePeriode)");
    // IS : le 31 décembre de l'exercice.
    expect(actions).toContain("profileOfCompany(company), Number(exercise), `${exercise}-12-31`)");
    const page = lire("src/pages/Tax.tsx");
    expect(page).toContain("`${exercise}-12-31`");
  });
});
