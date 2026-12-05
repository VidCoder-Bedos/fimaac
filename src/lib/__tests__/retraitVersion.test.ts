import { beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { getDB, resetDB, attendreMutations } from "../store";
import { enregistrerVersionRegle, retirerVersionRegle } from "../actions";
import { regrouperParCode, verdictRetraitVersion } from "../registreParCode";

const sleep = () => attendreMutations();
const lire = (p: string) => readFileSync(p, "utf8");
const jour = () => new Date().toISOString().slice(0, 10);
const groupes = () => regrouperParCode(getDB().taxRules, jour());
const tva = () => getDB().taxRules.find((r) => r.code === "TVA")!;

/**
 * P185 — un chevauchement nommé se résout là où il est nommé.
 *
 * La P184 détecte deux versions datées du même jour mais n'offre aucun geste :
 * l'écran dit le problème et laisse l'utilisateur le corriger ailleurs, ou
 * nulle part. Ici le retrait existe, il exige son motif, il laisse une trace, et
 * il refuse de vider un code de sa dernière version.
 */
describe("P185 — retirer une version du registre", () => {
  beforeEach(() => {
    resetDB();
  });

  it("le verdict refuse un code inconnu, une version inconnue et la dernière version", async () => {
    const g = groupes();
    expect(verdictRetraitVersion(g, "INCONNU", "x", "erreur").error).toContain("Aucune règle");
    expect(verdictRetraitVersion(g, "TVA", "inconnue", "erreur").error).toContain("Version inconnue");
    const id = tva().id;
    expect(verdictRetraitVersion(g, "TVA", id, "doublon").error).toContain("n'a qu'une version");
    // Avec deux versions, c'est le motif qui tranche.
    enregistrerVersionRegle(id, { taux: 20, dateEffet: "2027-01-01", verifie: false });
    await sleep();
    expect(verdictRetraitVersion(groupes(), "TVA", id, "ab").error).toContain("au moins 3 caractères");
    expect(verdictRetraitVersion(groupes(), "TVA", id, "doublon").ok).toBe(true);
  });

  it("avec deux versions, la seconde peut être retirée : la première reste en vigueur", async () => {
    const id = tva().id;
    enregistrerVersionRegle(id, { taux: 20, dateEffet: "2027-01-01", verifie: false });
    await sleep();
    expect(groupes().find((g) => g.code === "TVA")!.versions).toHaveLength(2);
    const seconde = getDB().taxRules.find((r) => r.code === "TVA" && r.rate === 20)!;
    const verdict = verdictRetraitVersion(groupes(), "TVA", seconde.id, "doublon de date");
    expect(verdict.ok).toBe(true);

    expect(retirerVersionRegle(seconde.id, "doublon de date")).toEqual({ ok: true });
    await sleep();
    const g = groupes().find((x) => x.code === "TVA")!;
    expect(g.versions).toHaveLength(1);
    expect(g.versions[0]!.id).toBe(id);
    expect(g.enVigueur?.id).toBe(id);
  });

  it("le retrait laisse une trace qui nomme la version et le motif", async () => {
    const id = tva().id;
    enregistrerVersionRegle(id, { taux: 20, dateEffet: "2027-01-01", verifie: false });
    await sleep();
    const seconde = getDB().taxRules.find((r) => r.code === "TVA" && r.rate === 20)!;
    retirerVersionRegle(seconde.id, "doublon de date d'effet");
    await sleep();
    const trace = getDB().auditLogs[0]!;
    expect(trace.action).toBe("TAX_RULE_DELETE");
    expect(trace.entity).toBe("TaxRule");
    expect(trace.after).toBe("TVA — version du 2027-01-01 (20 %) retirée — motif : doublon de date d'effet");
  });

  it("un retrait refusé ne retire rien et ne trace rien", async () => {
    const id = tva().id;
    const avant = getDB().auditLogs.length;
    const refus = retirerVersionRegle(id, "doublon");
    await sleep();
    expect(refus.ok).toBe(false);
    expect(getDB().taxRules.filter((r) => r.code === "TVA")).toHaveLength(1);
    expect(getDB().auditLogs.length).toBe(avant);
    const inconnue = retirerVersionRegle("regle-inexistante", "doublon");
    await sleep();
    expect(inconnue.error).toContain("Règle fiscale inconnue");
    expect(getDB().auditLogs.length).toBe(avant);
  });

  it("un motif vide ne passe pas, même avec deux versions", async () => {
    const id = tva().id;
    enregistrerVersionRegle(id, { taux: 20, dateEffet: "2027-01-01", verifie: false });
    await sleep();
    const seconde = getDB().taxRules.find((r) => r.code === "TVA" && r.rate === 20)!;
    const avant = getDB().auditLogs.length;
    expect(retirerVersionRegle(seconde.id, "   ").ok).toBe(false);
    await sleep();
    expect(getDB().taxRules.filter((r) => r.code === "TVA")).toHaveLength(2);
    expect(getDB().auditLogs.length).toBe(avant);
  });

  it("retirer la version en vigueur laisse l'ancienne reprendre, et le registre le dit", async () => {
    // Deux versions en vigueur successives : le 18 % puis le 20 %.
    const id = tva().id;
    enregistrerVersionRegle(id, { taux: 20, dateEffet: "2027-01-01", verifie: false });
    await sleep();
    const g = regrouperParCode(getDB().taxRules, "2027-06-30").find((x) => x.code === "TVA")!;
    expect(g.enVigueur!.rate).toBe(20);
    const seconde = getDB().taxRules.find((r) => r.code === "TVA" && r.rate === 20)!;
    retirerVersionRegle(seconde.id, "version annoncée trop tôt");
    await sleep();
    const apres = regrouperParCode(getDB().taxRules, "2027-06-30").find((x) => x.code === "TVA")!;
    expect(apres.enVigueur!.rate).toBe(18);
  });

  it("l'écran d'administration offre le retrait là où il signale le doublon", () => {
    const page = lire("src/pages/AdminPages.tsx");
    expect(page).toContain("retirerVersionRegle(retrait.id, retrait.motif)");
    expect(page).toContain("Motif du retrait");
    expect(page).toContain("Retirer une version du registre");
    expect(page).toContain("il restera au moins une version du code");
    // Une seule version : aucun bouton de retrait n'est proposé.
    expect(page).toContain("g.versions.length > 1 &&");
  });
});
