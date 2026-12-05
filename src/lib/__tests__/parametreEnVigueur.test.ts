import { describe, expect, it } from "vitest";
import {
  parametreEnVigueur,
  parametrePorte,
  parametresDuCode,
  phraseParametreEnVigueur,
} from "../seuilsFiscaux";
import { regrouperParCode } from "../registreParCode";
import { fenetreReportDepuisRegles } from "../fenetreDeficit";
import type { TaxRuleRef } from "../types";

const regle = (p: Partial<TaxRuleRef> & { id: string; code: string }): TaxRuleRef => ({
  name: p.code,
  rate: 18,
  base: "amount",
  country: "TG",
  source: "CGI",
  version: "1",
  verified: false,
  ...p,
});

/**
 * P188 — le seuil dont parle l'écran est celui que le calcul utilise.
 *
 * La P178 a posé les deux seuils sur la règle ; la P179 a permis plusieurs
 * versions d'un même code. Il restait deux lectures divergentes : l'écran de TVA
 * prenait la **première** règle du tableau (`db.taxRules.find(...)`), et la
 * fenêtre de report d'IS sa propre sélection. D'où une seule lecture ici, et ce
 * qu'elle doit dire.
 */
describe("P188 — un paramètre fiscal se lit dans la version en vigueur", () => {
  it("sans aucune règle, le repli est nommé", () => {
    const p = parametreEnVigueur([], "seuilTvaTrimestrielle", "2027-06-30");
    expect(p).toEqual({ valeur: 50_000_000, origine: "defaut" });
    expect(parametreEnVigueur([], "reportDeficitAnnees", "2027-06-30")).toEqual({
      valeur: 5,
      origine: "defaut",
    });
  });

  it("la règle datée qui porte le seuil le donne, avec sa date", () => {
    const p = parametreEnVigueur(
      [regle({ id: "t1", code: "TVA", effectiveFrom: "2026-01-01", seuilTvaTrimestrielle: 40_000_000 })],
      "seuilTvaTrimestrielle",
      "2027-06-30",
    );
    expect(p).toEqual({
      valeur: 40_000_000,
      origine: "registre",
      regleId: "t1",
      dateEffet: "2026-01-01",
    });
  });

  it("la version la plus récemment datée l'emporte", () => {
    const p = parametreEnVigueur(
      [
        regle({ id: "t1", code: "TVA", effectiveFrom: "2026-01-01", seuilTvaTrimestrielle: 40_000_000 }),
        regle({ id: "t2", code: "TVA", effectiveFrom: "2027-01-01", seuilTvaTrimestrielle: 60_000_000 }),
      ],
      "seuilTvaTrimestrielle",
      "2027-06-30",
    );
    expect(p.valeur).toBe(60_000_000);
    expect(p.regleId).toBe("t2");
  });

  it("une version postérieure qui ne dit rien du seuil ne l'efface pas", () => {
    const p = parametreEnVigueur(
      [
        regle({ id: "t1", code: "TVA", effectiveFrom: "2026-01-01", seuilTvaTrimestrielle: 40_000_000 }),
        regle({ id: "t2", code: "TVA", effectiveFrom: "2027-01-01", rate: 20 }),
      ],
      "seuilTvaTrimestrielle",
      "2027-06-30",
    );
    // Elle change un taux, pas le seuil : la valeur du registre tient toujours.
    expect(p).toMatchObject({ valeur: 40_000_000, regleId: "t1" });
  });

  it("une version dont la date d'effet n'est pas passée ne compte pas encore", () => {
    const p = parametreEnVigueur(
      [
        regle({ id: "t1", code: "TVA", effectiveFrom: "2026-01-01", seuilTvaTrimestrielle: 40_000_000 }),
        regle({ id: "t2", code: "TVA", effectiveFrom: "2028-01-01", seuilTvaTrimestrielle: 80_000_000 }),
      ],
      "seuilTvaTrimestrielle",
      "2027-06-30",
    );
    expect(p.valeur).toBe(40_000_000);
    expect(parametreEnVigueur(
      [
        regle({ id: "t1", code: "TVA", effectiveFrom: "2026-01-01", seuilTvaTrimestrielle: 40_000_000 }),
        regle({ id: "t2", code: "TVA", effectiveFrom: "2028-01-01", seuilTvaTrimestrielle: 80_000_000 }),
      ],
      "seuilTvaTrimestrielle",
      "2028-01-01",
    ).valeur).toBe(80_000_000);
  });

  it("le seuil ne se lit que sur le code qui le porte", () => {
    const p = parametreEnVigueur(
      [regle({ id: "i1", code: "IS", effectiveFrom: "2026-01-01", seuilTvaTrimestrielle: 12_000_000 })],
      "seuilTvaTrimestrielle",
      "2027-06-30",
    );
    expect(p.origine).toBe("defaut");
  });

  it("le défaut mesuré de l'écran : la première règle du tableau n'est pas celle en vigueur", () => {
    // Ordre du tableau : la version ancienne d'abord (elle ne porte rien), la
    // version en vigueur ensuite — ce que `.find((r) => r.code === "TVA")`
    // rendait, c'était la première : le seuil du registre était ignoré.
    const rules = [
      regle({ id: "t1", code: "TVA", effectiveFrom: "2025-01-01", rate: 18 }),
      regle({ id: "t2", code: "TVA", effectiveFrom: "2026-01-01", rate: 18, seuilTvaTrimestrielle: 40_000_000 }),
    ];
    expect(rules.find((r) => r.code === "TVA")?.seuilTvaTrimestrielle).toBeUndefined();
    expect(parametreEnVigueur(rules, "seuilTvaTrimestrielle", "2027-06-30")).toMatchObject({
      valeur: 40_000_000,
      origine: "registre",
    });
  });

  it("la fenêtre de report d'IS et l'écran lisent la même valeur", () => {
    const rules = [
      regle({ id: "i1", code: "IS", effectiveFrom: "2026-01-01", reportDeficitAnnees: 3 }),
      regle({ id: "i2", code: "IS", effectiveFrom: "2028-01-01", reportDeficitAnnees: 1 }),
    ];
    const fenetre = fenetreReportDepuisRegles(rules, "2027");
    const p = parametreEnVigueur(rules, "reportDeficitAnnees", "2027-12-31");
    expect(fenetre.limiteAnnees).toBe(3);
    expect(p.valeur).toBe(fenetre.limiteAnnees);
    expect(fenetre.regleId).toBe(p.regleId);
  });

  it("les phrases disent la provenance, jamais un nombre nu", () => {
    expect(phraseParametreEnVigueur("seuilTvaTrimestrielle", { valeur: 50_000_000, origine: "defaut" }))
      .toBe("seuil de trimestrialité : 50000000 FCFA (valeur par défaut, à confirmer)");
    expect(phraseParametreEnVigueur("reportDeficitAnnees", { valeur: 1, origine: "registre", dateEffet: "2026-01-01" }))
      .toBe("durée de report des déficits : 1 an (règle du 2026-01-01)");
    expect(phraseParametreEnVigueur("reportDeficitAnnees", { valeur: 3, origine: "defaut" }))
      .toContain("3 ans (valeur par défaut");
  });

  it("une version sans paramètre n'affiche rien ; celle qui en porte un le dit", () => {
    expect(parametrePorte(regle({ id: "t1", code: "TVA" }))).toBeNull();
    expect(parametrePorte(regle({ id: "t1", code: "TVA", seuilTvaTrimestrielle: 40_000_000 })))
      .toBe("seuil : 40000000 FCFA");
    expect(parametrePorte(regle({ id: "i1", code: "IS", reportDeficitAnnees: 1 }))).toBe("report : 1 an");
  });

  it("seuls TVA et IS portent un paramètre fiscal", () => {
    expect(parametresDuCode("TVA")).toEqual(["seuilTvaTrimestrielle"]);
    expect(parametresDuCode("IS")).toEqual(["reportDeficitAnnees"]);
    expect(parametresDuCode("TFE")).toEqual([]);
  });

  it("le registre par code expose le paramètre en vigueur de chaque code", () => {
    const groupes = regrouperParCode(
      [
        regle({ id: "t1", code: "TVA", effectiveFrom: "2026-01-01", seuilTvaTrimestrielle: 40_000_000 }),
        regle({ id: "i1", code: "IS", effectiveFrom: "2026-01-01", reportDeficitAnnees: 3 }),
        regle({ id: "f1", code: "TFE", effectiveFrom: "2026-01-01" }),
      ],
      "2027-06-30",
    );
    const tva = groupes.find((g) => g.code === "TVA")!;
    const is = groupes.find((g) => g.code === "IS")!;
    expect(tva.parametres).toEqual(["seuil de trimestrialité : 40000000 FCFA (règle du 2026-01-01)"]);
    expect(is.parametres).toEqual(["durée de report des déficits : 3 ans (règle du 2026-01-01)"]);
    expect(groupes.find((g) => g.code === "TFE")!.parametres).toEqual([]);
  });
});
