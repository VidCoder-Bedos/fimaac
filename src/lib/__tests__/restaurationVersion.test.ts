import { beforeEach, describe, expect, it } from "vitest";
import { getDB, resetDB, COLLECTION_KEYS, DB_VERSION } from "../store";
import { enregistrerVersionRegle, restaurerVersionRegle, retirerVersionRegle } from "../actions";
import { phraseEntree, verdictRestauration } from "../corbeilleRegles";
import { regrouperParCode } from "../registreParCode";
import type { TaxRuleRef, TaxRuleTrashEntry } from "../types";

const sleep = () => new Promise((r) => setTimeout(r, 150));
const jour = () => new Date().toISOString().slice(0, 10);
const tva = () => getDB().taxRules.filter((r) => r.code === "TVA")[0]!;
const corbeille = () => getDB().taxRuleTrash;

/** Une version TVA datée de 2027, créée par le geste réel (P179). */
async function secondeVersion(taux = 20): Promise<TaxRuleRef> {
  const id = tva().id;
  enregistrerVersionRegle(id, { taux, dateEffet: "2027-01-01", verifie: false });
  await sleep();
  return getDB().taxRules.find((r) => r.code === "TVA" && r.rate === taux)!;
}

const entree = (r: TaxRuleRef, motif = "doublon de date"): TaxRuleTrashEntry => ({
  regle: r,
  retireeLe: "2026-11-28T10:00:00.000Z",
  motif,
});

/**
 * P189 — une version retirée se range, elle ne s'évapore pas.
 *
 * La P185 retirait la version du registre : le motif restait au journal, la
 * version elle-même disparaissait. Une règle retirée par erreur ne se remettait
 * qu'à la main, et rien ne disait ce qui manquait.
 */
describe("P189 — la corbeille des versions retirées", () => {
  beforeEach(() => {
    resetDB();
  });

  it("le retrait range la version dans la corbeille, intacte", async () => {
    const v = await secondeVersion();
    const avant = { ...v };
    expect(retirerVersionRegle(v.id, "doublon de date d'effet")).toEqual({ ok: true });
    await sleep();
    expect(corbeille()).toHaveLength(1);
    const e = corbeille()[0]!;
    expect(e.regle).toEqual(avant);
    expect(e.motif).toBe("doublon de date d'effet");
    expect(e.retireeLe.slice(0, 10)).toBe(new Date().toISOString().slice(0, 10));
    expect(getDB().taxRules.some((r) => r.id === v.id)).toBe(false);
  });

  it("le verdict refuse une entrée inconnue, un motif court et une version déjà au registre", () => {
    const v = tva();
    const faux: TaxRuleRef = { ...v, id: "regle-fantome", rate: 20, effectiveFrom: "2027-01-01" };
    expect(verdictRestauration([], getDB().taxRules, "regle-fantome", "erreur").error).toContain("inconnue dans la corbeille");
    expect(verdictRestauration([entree(faux)], getDB().taxRules, "regle-fantome", "ab").error).toContain("au moins 3 caractères");
    expect(verdictRestauration([entree(v)], getDB().taxRules, v.id, "déjà là").error).toContain("déjà au registre");
  });

  it("le verdict refuse de recréer deux versions datées du même jour", () => {
    const v = tva();
    const registre = getDB().taxRules;
    const jourDuCode = registre[0]!.effectiveFrom;
    const autre: TaxRuleRef = { ...v, id: "regle-jumelle", rate: 21, effectiveFrom: jourDuCode };
    const verdict = verdictRestauration([entree(autre)], registre, "regle-jumelle", "remise en place");
    expect(verdict.ok).toBe(false);
    expect(verdict.error).toContain("porte déjà une version");
    expect(verdict.error).toContain("se chevaucheraient");
  });

  it("la restauration remet la version telle quelle et vide la corbeille", async () => {
    const v = await secondeVersion(20);
    retirerVersionRegle(v.id, "retrait fait par erreur");
    await sleep();
    expect(corbeille()).toHaveLength(1);

    expect(restaurerVersionRegle(v.id, "retrait fait par erreur")).toEqual({ ok: true });
    await sleep();
    expect(corbeille()).toHaveLength(0);
    expect(getDB().taxRules.find((r) => r.id === v.id)).toEqual(v);
    expect(regrouperParCode(getDB().taxRules, jour()).find((g) => g.code === "TVA")!.versions).toHaveLength(2);
  });

  it("la restauration laisse une trace qui nomme la version et le motif", async () => {
    const v = await secondeVersion(20);
    retirerVersionRegle(v.id, "retrait fait par erreur");
    await sleep();
    restaurerVersionRegle(v.id, "retrait fait par erreur");
    await sleep();
    const trace = getDB().auditLogs[0]!;
    expect(trace.action).toBe("TAX_RULE_RESTORE");
    expect(trace.entity).toBe("TaxRule");
    expect(trace.entityId).toBe(v.id);
    expect(trace.after).toBe("TVA — version du 2027-01-01 (20 %) restaurée — motif : retrait fait par erreur");
  });

  it("une restauration refusée n'écrit rien : ni registre, ni corbeille, ni journal", async () => {
    const v = await secondeVersion(20);
    retirerVersionRegle(v.id, "retrait fait par erreur");
    await sleep();
    const traces = getDB().auditLogs.length;
    const registre = getDB().taxRules.length;

    expect(restaurerVersionRegle(v.id, "ab").ok).toBe(false);
    expect(restaurerVersionRegle("regle-inexistante", "remise en place").ok).toBe(false);
    await sleep();
    expect(getDB().taxRules.length).toBe(registre);
    expect(corbeille()).toHaveLength(1);
    expect(getDB().auditLogs.length).toBe(traces);
  });

  it("restaurer deux fois est refusé : la corbeille ne rend pas deux fois la même version", async () => {
    const v = await secondeVersion(20);
    retirerVersionRegle(v.id, "retrait fait par erreur");
    await sleep();
    expect(restaurerVersionRegle(v.id, "remise en place").ok).toBe(true);
    await sleep();
    const second = restaurerVersionRegle(v.id, "remise en place");
    expect(second.ok).toBe(false);
    expect(second.error).toContain("inconnue dans la corbeille");
    expect(getDB().taxRules.filter((r) => r.code === "TVA")).toHaveLength(2);
  });

  it("la version restaurée gouverne de nouveau à sa date", async () => {
    const v = await secondeVersion(20);
    retirerVersionRegle(v.id, "retrait fait par erreur");
    await sleep();
    expect(regrouperParCode(getDB().taxRules, "2027-06-30").find((g) => g.code === "TVA")!.enVigueur!.rate).toBe(18);
    restaurerVersionRegle(v.id, "remise en place");
    await sleep();
    const g = regrouperParCode(getDB().taxRules, "2027-06-30").find((x) => x.code === "TVA")!;
    expect(g.enVigueur!.id).toBe(v.id);
    expect(g.enVigueur!.rate).toBe(20);
  });

  it("la phrase de corbeille dit le code, la version, la date de retrait et le motif", () => {
    const v: TaxRuleRef = { ...tva(), id: "regle-x", code: "TVA", rate: 20, effectiveFrom: "2027-01-01" };
    expect(phraseEntree(entree(v, "doublon de date"))).toBe(
      "TVA — version du 2027-01-01 (20 %) retirée le 2026-11-28 — motif : doublon de date",
    );
    const sansDate: TaxRuleRef = { ...v, effectiveFrom: undefined };
    expect(phraseEntree(entree(sansDate))).toContain("version sans date d'effet");
  });

  it("la collection est déclarée dans le schéma : un état antérieur la reçoit vide", () => {
    expect(DB_VERSION).toBeGreaterThanOrEqual(9);
    expect(COLLECTION_KEYS).toContain("taxRuleTrash");
    // Le seed la fournit : sans elle, `mutate` écrirait dans `undefined`.
    expect(Array.isArray(getDB().taxRuleTrash)).toBe(true);
    expect(getDB().taxRuleTrash).toHaveLength(0);
  });
});
