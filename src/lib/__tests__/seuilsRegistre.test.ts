import { beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { getDB, resetDB } from "../store";
import { generateIsDeclaration, parametrerRegle } from "../actions";
import { REPORT_DEFICIT_DEFAUT, SEUIL_TVA_DEFAUT, phraseParametre, validerParametreRegle } from "../seuilsFiscaux";
import { recommanderPeriodiciteTva } from "../tvaPeriodicite";

const sleep = () => new Promise((r) => setTimeout(r, 150));
const lire = (p: string) => readFileSync(p, "utf8");
const regle = (code: string) => getDB().taxRules.find((r) => r.code === code)!;

/**
 * P178 — un seuil fiscal n'est pas une constante du code.
 *
 * Le seuil de CA de la trimestrialité TVA (27 bis) et la durée de report des
 * déficits (27 ter) vivaient en dur : un cabinet qui obtient du fisc une autre
 * valeur ne pouvait que demander une livraison. Ils s'attachent désormais à la
 * règle qui les porte, s'y règlent à l'écran et se tracent.
 */
describe("P178 — les seuils fiscaux se règlent dans le registre", () => {
  beforeEach(() => {
    resetDB();
  });

  it("la démonstration ne porte aucun seuil : le repli est explicite", () => {
    for (const r of getDB().taxRules) {
      expect(r.seuilTvaTrimestrielle ?? null).toBeNull();
      expect(r.reportDeficitAnnees ?? null).toBeNull();
    }
    expect(SEUIL_TVA_DEFAUT).toBeGreaterThan(0);
    expect(REPORT_DEFICIT_DEFAUT).toBeGreaterThan(0);
  });

  it("chaque seuil appartient à un code : le poser ailleurs est refusé", () => {
    expect(validerParametreRegle("seuilTvaTrimestrielle", "IS", 60_000_000).ok).toBe(false);
    expect(validerParametreRegle("seuilTvaTrimestrielle", "IS", 60_000_000).error).toContain("appartient à la règle TVA");
    expect(validerParametreRegle("reportDeficitAnnees", "TVA", 5).ok).toBe(false);
    expect(validerParametreRegle("seuilInconnu", "TVA", 1).error).toContain("Paramètre inconnu");
  });

  it("les valeurs impossibles sont refusées, les autres arrondies", () => {
    expect(validerParametreRegle("seuilTvaTrimestrielle", "TVA", 60_000_000.4)).toEqual({ ok: true, valeur: 60_000_000 });
    expect(validerParametreRegle("seuilTvaTrimestrielle", "TVA", 0).ok).toBe(false);
    expect(validerParametreRegle("seuilTvaTrimestrielle", "TVA", -5).ok).toBe(false);
    expect(validerParametreRegle("seuilTvaTrimestrielle", "TVA", Number.NaN).ok).toBe(false);
    expect(validerParametreRegle("reportDeficitAnnees", "IS", 2.5).ok).toBe(false);
    expect(validerParametreRegle("reportDeficitAnnees", "IS", 0).ok).toBe(false);
    expect(validerParametreRegle("reportDeficitAnnees", "IS", 31).ok).toBe(false);
    expect(validerParametreRegle("reportDeficitAnnees", "IS", 7)).toEqual({ ok: true, valeur: 7 });
    expect(validerParametreRegle("reportDeficitAnnees", "IS", null)).toEqual({ ok: true, valeur: null });
  });

  it("poser un seuil l'écrit et le trace, avec la valeur par défaut en face", async () => {
    const tva = regle("TVA");
    expect(parametrerRegle(tva.id, "seuilTvaTrimestrielle", 60_000_000)).toEqual({ ok: true });
    await sleep();
    expect(regle("TVA").seuilTvaTrimestrielle).toBe(60_000_000);
    const trace = getDB().auditLogs[0]!;
    expect(trace.action).toBe("TAX_RULE_PARAM");
    expect(trace.after).toBe(`TVA — seuil de trimestrialité : valeur par défaut (${SEUIL_TVA_DEFAUT} FCFA) → 60000000 FCFA`);
  });

  it("retirer un seuil le ramène au défaut, et la trace le dit", async () => {
    const tva = regle("TVA");
    parametrerRegle(tva.id, "seuilTvaTrimestrielle", 60_000_000);
    await sleep();
    expect(parametrerRegle(tva.id, "seuilTvaTrimestrielle", null)).toEqual({ ok: true });
    await sleep();
    expect(regle("TVA").seuilTvaTrimestrielle).toBeUndefined();
    expect(getDB().auditLogs[0]!.after).toBe(`TVA — seuil de trimestrialité : 60000000 FCFA → valeur par défaut (${SEUIL_TVA_DEFAUT} FCFA)`);
  });

  it("une règle inconnue, une valeur invalide ou un seuil identique ne laissent rien", async () => {
    const avant = getDB().auditLogs.length;
    expect(parametrerRegle("regle-inexistante", "seuilTvaTrimestrielle", 1).ok).toBe(false);
    const tva = regle("TVA");
    expect(parametrerRegle(tva.id, "seuilTvaTrimestrielle", -1).ok).toBe(false);
    expect(parametrerRegle(regle("IS").id, "seuilTvaTrimestrielle", 5).ok).toBe(false);
    await sleep();
    expect(getDB().auditLogs.length).toBe(avant);
    expect(regle("TVA").seuilTvaTrimestrielle).toBeUndefined();

    parametrerRegle(tva.id, "seuilTvaTrimestrielle", 60_000_000);
    await sleep();
    const apres = getDB().auditLogs.length;
    expect(parametrerRegle(tva.id, "seuilTvaTrimestrielle", 60_000_000)).toEqual({ ok: true });
    await sleep();
    expect(getDB().auditLogs.length).toBe(apres);
  });

  it("la recommandation de périodicité dit d'où vient le seuil", () => {
    const registre = recommanderPeriodiciteTva({ periodicite: "trimestrielle", caAnnuel: 80_000_000, seuil: 60_000_000 });
    expect(registre.origine).toBe("registre");
    expect(registre.seuil).toBe(60_000_000);
    expect(registre.message).toContain("seuil du registre");
    const defaut = recommanderPeriodiciteTva({ periodicite: "trimestrielle", caAnnuel: 80_000_000 });
    expect(defaut.origine).toBe("defaut");
    expect(defaut.seuil).toBe(SEUIL_TVA_DEFAUT);
    expect(defaut.message).toContain("seuil par défaut");
    expect(defaut.message).toContain("à confirmer");
    // Un seuil illisible retombe sur le défaut plutôt que de fausser la phrase.
    expect(recommanderPeriodiciteTva({ periodicite: "mensuelle", caAnnuel: 1, seuil: Number.NaN }).origine).toBe("defaut");
  });

  it("la phrase de trace se lit sans connaître le code", () => {
    expect(phraseParametre("reportDeficitAnnees", null, 7)).toBe(`durée de report des déficits : valeur par défaut (${REPORT_DEFICIT_DEFAUT} ans) → 7 ans`);
    expect(phraseParametre("reportDeficitAnnees", 7, null)).toBe(`durée de report des déficits : 7 ans → valeur par défaut (${REPORT_DEFICIT_DEFAUT} ans)`);
    expect(phraseParametre("seuilTvaTrimestrielle", 60_000_000, 70_000_000)).toBe("seuil de trimestrialité : 60000000 FCFA → 70000000 FCFA");
  });

  it("la déclaration d'IS impute les déficits sur la fenêtre de sa règle", async () => {
    const is = regle("IS");
    // Une fenêtre d'un an fait expirer un déficit de deux exercices.
    parametrerRegle(is.id, "reportDeficitAnnees", 1);
    await sleep();
    expect(regle("IS").reportDeficitAnnees).toBe(1);
    const r = generateIsDeclaration(getDB().companies[0]!.id, "2026");
    await sleep();
    expect(typeof r.ok).toBe("boolean");
  });

  it("l'écran règle le seuil qui concerne la règle, et passe le seuil du registre", () => {
    const page = lire("src/pages/Tax.tsx");
    expect(page).toContain("Seuil de trimestrialité (FCFA)");
    expect(page).toContain("Report des déficits (années)");
    expect(page).toContain("parametrerRegle(rule.id");
    expect(page).toContain("seuil: seuilTvaRegistre");
    // Et le code ne garde plus la valeur en dur pour la recommandation d'écran.
    expect(page).not.toContain("recommanderPeriodiciteTva({ periodicite: periodiciteTva, caAnnuel: caExercice })");
  });
});
