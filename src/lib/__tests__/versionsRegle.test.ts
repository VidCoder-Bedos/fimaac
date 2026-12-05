import { beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { getDB, resetDB, attendreMutations } from "../store";
import { enregistrerVersionRegle } from "../actions";
import { idVersion, libelleVersion, verdictNouvelleVersion, versionsDuCode } from "../versionsRegle";
import { profileOfCompany, resolveTaxRule } from "../taxRegime";

const sleep = () => attendreMutations();
const regle = (code: string) => getDB().taxRules.find((r) => r.code === code)!;
const versions = (code: string) => versionsDuCode(getDB().taxRules, code);

/**
 * P179 — une règle qui change prend une version, elle ne se réécrit pas.
 *
 * Avant : changer le taux réécrivait **toutes** les reprises du code, décaler la
 * date **écrasait** la précédente, et deux règles du même code pouvaient prendre
 * effet le même jour sans que rien ne le dise. Ici la devancière reste intacte,
 * la date déjà prise est refusée, et un seul geste produit une seule trace.
 */
describe("P179 — versionner une règle fiscale", () => {
  beforeEach(() => {
    resetDB();
  });

  it("un taux différent à une date nouvelle crée une version, sans toucher la devancière", async () => {
    const tva = regle("TVA");
    const avant = { id: tva.id, rate: tva.rate, date: tva.effectiveFrom };
    expect(enregistrerVersionRegle(tva.id, { taux: 20, dateEffet: "2026-07-01", verifie: false })).toEqual({ ok: true });
    await sleep();
    const liste = versions("TVA");
    expect(liste.map((r) => r.rate)).toEqual([18, 20]);
    expect(liste.map((r) => r.effectiveFrom)).toEqual(["2026-01-01", "2026-07-01"]);
    expect(liste[1]!.id).toBe(idVersion(tva, "2026-07-01"));
    // La devancière est intacte : ni son taux, ni sa date, ni son badge.
    const survivante = getDB().taxRules.find((r) => r.id === avant.id)!;
    expect([survivante.rate, survivante.effectiveFrom, survivante.verified]).toEqual([avant.rate, avant.date, tva.verified]);
    const trace = getDB().auditLogs[0]!;
    expect(trace.action).toBe("TAX_RULE_VERSION");
    expect(trace.after).toBe("TVA — nouvelle version au 2026-07-01 : 18 % → 20 %");
  });

  it("la résolution par date suit les versions : juin garde 18 %, juillet prend 20 %", async () => {
    const tva = regle("TVA");
    enregistrerVersionRegle(tva.id, { taux: 20, dateEffet: "2026-07-01", verifie: false });
    await sleep();
    const profil = profileOfCompany(getDB().companies[0]!);
    const juin = resolveTaxRule(getDB().taxRules, "TVA", profil, 2026, "2026-06-30");
    const juillet = resolveTaxRule(getDB().taxRules, "TVA", profil, 2026, "2026-07-15");
    expect(juin.rule?.rate).toBe(18);
    expect(juillet.rule?.rate).toBe(20);
  });

  it("une date déjà prise par une autre version du même code est refusée", async () => {
    const tva = regle("TVA");
    enregistrerVersionRegle(tva.id, { taux: 20, dateEffet: "2026-07-01", verifie: false });
    await sleep();
    const avant = getDB().auditLogs.length;
    const r = enregistrerVersionRegle(tva.id, { taux: 25, dateEffet: "2026-07-01", verifie: false });
    await sleep();
    expect(r.ok).toBe(false);
    expect(r.error).toContain("prend déjà effet au 2026-07-01");
    expect(getDB().auditLogs.length).toBe(avant);
    expect(versions("TVA").length).toBe(2);
  });

  it("une version ne peut pas prendre effet avant celle qu'elle remplace", async () => {
    const tva = regle("TVA");
    const r = enregistrerVersionRegle(tva.id, { taux: 20, dateEffet: "2025-12-31", verifie: false });
    expect(r.ok).toBe(false);
    expect(r.error).toContain("ne peut pas prendre effet avant celle qu'elle remplace (2026-01-01)");
    expect(versions("TVA").length).toBe(1);
  });

  it("même date et même taux : rien n'est écrit, rien n'est tracé", async () => {
    const tva = regle("TVA");
    const avant = getDB().auditLogs.length;
    expect(enregistrerVersionRegle(tva.id, { taux: tva.rate, dateEffet: tva.effectiveFrom!, verifie: tva.verified })).toEqual({ ok: true });
    await sleep();
    expect(getDB().auditLogs.length).toBe(avant);
    expect(versions("TVA").length).toBe(1);
  });

  it("même date, taux corrigé : la version se corrige sur place, une seule trace", async () => {
    const tva = regle("TVA");
    const avantTrace = getDB().auditLogs.length;
    expect(enregistrerVersionRegle(tva.id, { taux: 20, dateEffet: "2026-01-01", verifie: true })).toEqual({ ok: true });
    await sleep();
    expect(versions("TVA").length).toBe(1);
    expect(regle("TVA").rate).toBe(20);
    expect(regle("TVA").verified).toBe(true);
    expect(getDB().auditLogs.length).toBe(avantTrace + 1);
    expect(getDB().auditLogs[0]!.action).toBe("TAX_RULE_EDIT");
  });

  it("même taux, date corrigée : la date de cette version bouge, pas de doublon", async () => {
    const tva = regle("TVA");
    expect(enregistrerVersionRegle(tva.id, { taux: tva.rate, dateEffet: "2026-02-01", verifie: tva.verified })).toEqual({ ok: true });
    await sleep();
    expect(versions("TVA").length).toBe(1);
    expect(regle("TVA").effectiveFrom).toBe("2026-02-01");
    expect(getDB().auditLogs[0]!.action).toBe("TAX_RULE_DATE");
    expect(getDB().auditLogs[0]!.after).toBe("TVA — date d'effet : 2026-01-01 → 2026-02-01");
  });

  it("les dates et les taux impossibles sont refusés, sans rien écrire", async () => {
    const tva = regle("TVA");
    const avant = getDB().auditLogs.length;
    const cas: Array<[number, string | null, string]> = [
      [-1, "2026-07-01", "Taux refusé"],
      [120, "2026-07-01", "Taux refusé"],
      [Number.NaN, "2026-07-01", "Taux refusé"],
      [20, "2026-02-30", "n'est pas une date réelle"],
      [20, "01/07/2026", "n'est pas une date réelle"],
    ];
    for (const [taux, date, attendu] of cas) {
      const r = enregistrerVersionRegle(tva.id, { taux, dateEffet: date, verifie: false });
      expect(r.ok).toBe(false);
      expect(r.error).toContain(attendu);
    }
    expect(enregistrerVersionRegle("regle-inexistante", { taux: 20, dateEffet: null, verifie: false }).error).toContain("Règle fiscale inconnue");
    await sleep();
    expect(getDB().auditLogs.length).toBe(avant);
    expect(versions("TVA").length).toBe(1);
    expect(regle("TVA").rate).toBe(18);
  });

  it("une nouvelle version hérite des seuils de sa devancière (P178)", async () => {
    const { parametrerRegle } = await import("../actions");
    const tva = regle("TVA");
    parametrerRegle(tva.id, "seuilTvaTrimestrielle", 60_000_000);
    await sleep();
    enregistrerVersionRegle(tva.id, { taux: 20, dateEffet: "2026-07-01", verifie: false });
    await sleep();
    expect(versions("TVA")[1]!.seuilTvaTrimestrielle).toBe(60_000_000);
  });

  it("le verdict se lit sans écrire, et nomme les quatre issues", () => {
    const tva = regle("TVA");
    expect(verdictNouvelleVersion(getDB().taxRules, tva, { taux: 18, dateEffet: "2026-01-01", verifie: tva.verified })).toEqual({ ok: true, mode: "rien" });
    expect(verdictNouvelleVersion(getDB().taxRules, tva, { taux: 19, dateEffet: "2026-01-01", verifie: tva.verified })).toEqual({ ok: true, mode: "maj" });
    expect(verdictNouvelleVersion(getDB().taxRules, tva, { taux: 18, dateEffet: "2026-03-01", verifie: tva.verified })).toEqual({ ok: true, mode: "date" });
    expect(verdictNouvelleVersion(getDB().taxRules, tva, { taux: 19, dateEffet: "2026-03-01", verifie: tva.verified })).toEqual({ ok: true, mode: "nouvelle" });
  });

  it("le libellé d'une version se lit d'un coup d'œil", () => {
    const tva = regle("TVA");
    expect(libelleVersion(tva)).toBe("au 2026-01-01 · 18 %");
    expect(libelleVersion({ ...tva, verified: true })).toBe("au 2026-01-01 · 18 % · vérifiée");
    expect(libelleVersion({ ...tva, effectiveFrom: undefined })).toBe("sans date (toute période) · 18 %");
  });

  it("l'écran n'a plus qu'un bouton, et montre les versions", () => {
    const page = readFileSync("src/pages/Tax.tsx", "utf8");
    expect(page).toContain("enregistrerVersionRegle(rule.id");
    expect(page).toContain("Versions de {rule.code}");
    expect(page).toContain("versionsDuCode(db.taxRules");
    // Les deux gestes d'avant ont disparu : une seule main pour un seul fait.
    expect(page).not.toContain("updateTaxRate");
    expect(page).not.toContain("Enregistrer la date");
  });
});
