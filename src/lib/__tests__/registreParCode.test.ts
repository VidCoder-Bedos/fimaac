import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { phraseDoublons, phraseGroupe, regrouperParCode } from "../registreParCode";
import type { TaxRuleRef } from "../types";

const lire = (p: string) => readFileSync(p, "utf8");

const regle = (over: Partial<TaxRuleRef> = {}): TaxRuleRef => ({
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

/**
 * P184 — le registre se lit par code, et la version en vigueur se voit.
 *
 * Depuis la P179 un même code peut porter plusieurs reprises ; l'écran
 * d'administration les affichait à plat, sans dire laquelle vaut aujourd'hui.
 */
describe("P184 — le registre groupé par code", () => {
  it("groupe les reprises d'un code, du plus ancien au plus récent", () => {
    const rules = [
      regle({ id: "tva-2027", rate: 20, effectiveFrom: "2027-01-01" }),
      regle({ id: "tva-2026", rate: 18 }),
    ];
    const groupes = regrouperParCode(rules, "2026-06-30");
    expect(groupes).toHaveLength(1);
    expect(groupes[0]!.versions.map((r) => r.id)).toEqual(["tva-2026", "tva-2027"]);
    expect(groupes[0]!.enVigueur?.id).toBe("tva-2026");
  });

  it("désigne la version en vigueur à la date demandée", () => {
    const rules = [regle({ id: "tva-2026", rate: 18 }), regle({ id: "tva-2027", rate: 20, effectiveFrom: "2027-01-01" })];
    expect(regrouperParCode(rules, "2027-03-01")[0]!.enVigueur?.id).toBe("tva-2027");
    expect(regrouperParCode(rules, "2025-12-31")[0]!.enVigueur).toBeNull();
  });

  it("une règle sans date vaut sur toute période et reste la première", () => {
    const rules = [regle({ id: "sans-date", effectiveFrom: undefined }), regle({ id: "datee" })];
    const g = regrouperParCode(rules, "2026-06-30")[0]!;
    expect(g.versions[0]!.id).toBe("sans-date");
    expect(g.enVigueur?.id).toBe("datee");
  });

  it("trie les codes, et ne mélange pas leurs versions", () => {
    const rules = [regle({ id: "is", code: "IS", rate: 27 }), regle({ id: "tva" }), regle({ id: "tss", code: "TSS", rate: 0 })];
    expect(regrouperParCode(rules, "2026-06-30").map((g) => g.code)).toEqual(["IS", "TSS", "TVA"]);
  });

  it("signale deux versions datées du même jour", () => {
    const rules = [
      regle({ id: "a", rate: 18 }),
      regle({ id: "b", rate: 20 }),
      regle({ id: "c", rate: 22, effectiveFrom: "2026-07-01" }),
    ];
    const g = regrouperParCode(rules, "2026-12-31")[0]!;
    expect(g.doublons).toEqual(["2026-01-01"]);
    expect(phraseDoublons(g)).toContain("2026-01-01");
    expect(phraseDoublons(g)).toContain("la plus récente l'emporte en silence");
  });

  it("aucun doublon : aucune phrase", () => {
    const g = regrouperParCode([regle({ id: "a" }), regle({ id: "b", effectiveFrom: "2027-01-01" })], "2026-06-30")[0]!;
    expect(g.doublons).toEqual([]);
    expect(phraseDoublons(g)).toBeNull();
  });

  it("la phrase d'un groupe dit combien de versions et laquelle vaut", () => {
    const deux = regrouperParCode(
      [regle({ id: "tva-2026", rate: 18 }), regle({ id: "tva-2027", rate: 20, effectiveFrom: "2027-01-01" })],
      "2027-03-01",
    )[0]!;
    expect(phraseGroupe(deux, "2027-03-01")).toBe("2 versions · en vigueur au 2027-03-01 : 20 % depuis le 2027-01-01");
    const une = regrouperParCode([regle({ id: "tva" })], "2026-06-30")[0]!;
    expect(phraseGroupe(une, "2026-06-30")).toBe("1 version · en vigueur au 2026-06-30 : 18 % depuis le 2026-01-01");
  });

  it("sans version en vigueur, la phrase le dit au lieu de se taire", () => {
    const futur = regrouperParCode([regle({ id: "tva-2030", effectiveFrom: "2030-01-01" })], "2026-06-30")[0]!;
    expect(futur.enVigueur).toBeNull();
    expect(phraseGroupe(futur, "2026-06-30")).toBe("1 version · aucune version en vigueur au 2026-06-30");
  });

  it("un registre vide ne produit aucun groupe", () => {
    expect(regrouperParCode([], "2026-06-30")).toEqual([]);
  });

  it("l'écran d'administration lit le registre par code, plus à plat", () => {
    const page = lire("src/pages/AdminPages.tsx");
    expect(page).toContain("regrouperParCode(db.taxRules, jourDuJour)");
    expect(page).toContain("phraseGroupe(g, jourDuJour)");
    expect(page).toContain("phraseDoublons(g)");
    expect(page).toContain("en vigueur");
    expect(page).not.toContain("db.taxRules.map((r) => (");
  });
});
