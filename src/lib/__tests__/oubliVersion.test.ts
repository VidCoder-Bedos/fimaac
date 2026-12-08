import { beforeEach, describe, expect, it } from "vitest";
import { getDB, resetDB } from "../store";
import { enregistrerVersionRegle, oublierVersionRegle, retirerVersionRegle } from "../actions";
import { phraseOubli, phraseOubliTrace, verdictOubli } from "../corbeilleRegles";
import type { TaxRuleRef, TaxRuleTrashEntry } from "../types";

const attendre = () => import("../store").then((m) => m.attendreMutations());
const jour = (decalage = 0) => new Date(Date.now() + decalage * 86_400_000).toISOString().slice(0, 10);
const tva = () => getDB().taxRules.filter((r) => r.code === "TVA")[0]!;
const corbeille = () => getDB().taxRuleTrash;

/** Une entrée de corbeille datée : `jours` jours avant aujourd'hui. */
const entree = (r: TaxRuleRef, jours: number, motif = "doublon de date"): TaxRuleTrashEntry => ({
  regle: r,
  retireeLe: new Date(Date.now() - jours * 86_400_000).toISOString(),
  motif,
});

const regle = (id = "regle-x"): TaxRuleRef => ({ ...tva(), id, rate: 20, effectiveFrom: "2027-01-01" });

/**
 * P193 — une version retirée peut être oubliée, mais pas tout de suite.
 *
 * La P189 a rangé les versions retirées au lieu de les effacer : le registre les
 * perd, la corbeille les garde. Sans borne, la corbeille garde tout pour
 * toujours et « oublié » n'est plus un mot possible. L'oubli existe ici — après
 * un trimestre, avec son motif, et le journal garde la description de ce qui
 * disparaît.
 */
describe("P193 — la corbeille ne grossit pas sans fin", () => {
  beforeEach(() => {
    resetDB();
  });

  it("une version fraîchement retirée ne peut pas être oubliée, et le refus dit la date", () => {
    const v = entree(regle(), 3);
    const verdict = verdictOubli([v], "regle-x", "retrait confirmé", jour());
    expect(verdict.ok).toBe(false);
    expect(verdict.error).toContain("depuis 3 jour(s)");
    expect(verdict.error).toContain("qu'après 90 jours");
    expect(verdict.error).toContain("oubliable à partir du");
  });

  it("le délai est un trimestre, compté en jours entiers", () => {
    // 90 jours : oubliable ; 89 : encore un jour à attendre. La borne se lit dans
    // le verdict, pas dans un nombre recopié par le test.
    expect(verdictOubli([entree(regle(), 90)], "regle-x", "retrait confirmé", jour()).ok).toBe(true);
    const presque = verdictOubli([entree(regle(), 89)], "regle-x", "retrait confirmé", jour());
    expect(presque.ok).toBe(false);
    expect(presque.error).toContain("depuis 89 jour(s)");
    // Une date illisible ne fait pas exploser le compte : elle vaut zéro jour,
    // et la phrase le dit au lieu de lever `Invalid time value` (l'écran rend ce
    // badge pour chaque entrée de la corbeille).
    const abimee = { ...entree(regle(), 0), retireeLe: "pas une date" };
    expect(verdictOubli([abimee], "regle-x", "retrait confirmé", jour()).ok).toBe(false);
    expect(phraseOubli(abimee, jour())).toBe("date de retrait illisible — oubliable après vérification");
  });

  it("oublier demande son motif, et refuse une entrée inconnue", () => {
    expect(verdictOubli([], "regle-x", "retrait confirmé", jour()).error).toContain("inconnue dans la corbeille");
    expect(verdictOubli([entree(regle(), 200)], "regle-x", "ab", jour()).error).toContain("au moins 3 caractères");
    expect(verdictOubli([entree(regle(), 200)], "regle-x", "retrait confirmé", jour()).ok).toBe(true);
  });

  it("la corbeille dit quand une version devient oubliable", () => {
    expect(phraseOubli(entree(regle(), 10), jour())).toContain("encore 80 jour(s)");
    expect(phraseOubli(entree(regle(), 200), jour())).toBe("oubliable dès maintenant");
  });

  it("l'oubli retire l'entrée de la corbeille et laisse une trace qui décrit ce qui disparaît", async () => {
    const v = await (async () => {
      const id = tva().id;
      enregistrerVersionRegle(id, { taux: 20, dateEffet: "2027-01-01", verifie: false });
      await attendre();
      return getDB().taxRules.find((r) => r.code === "TVA" && r.rate === 20)!;
    })();
    retirerVersionRegle(v.id, "doublon de date d'effet");
    await attendre();
    expect(corbeille()).toHaveLength(1);

    // Vieillir l'entrée : c'est le seul moyen d'atteindre le trimestre sans
    // attendre trois mois.
    const db = getDB();
    db.taxRuleTrash[0]!.retireeLe = new Date(Date.now() - 120 * 86_400_000).toISOString();
    expect(oublierVersionRegle(v.id, "retrait confirmé")).toEqual({ ok: true });
    await attendre();

    expect(corbeille()).toHaveLength(0);
    expect(getDB().taxRules.some((r) => r.id === v.id)).toBe(false);
    const trace = getDB().auditLogs[0]!;
    expect(trace.action).toBe("TAX_RULE_FORGET");
    expect(trace.entity).toBe("TaxRule");
    expect(trace.after).toContain("TVA — version du 2027-01-01 (20 %) oubliée de la corbeille");
    expect(trace.after).toContain("motif du retrait : doublon de date d'effet");
    expect(trace.after).toContain("motif de l'oubli : retrait confirmé");
  });

  it("un oubli refusé n'écrit rien : ni corbeille, ni registre, ni journal", async () => {
    const id = tva().id;
    enregistrerVersionRegle(id, { taux: 20, dateEffet: "2027-01-01", verifie: false });
    await attendre();
    const v = getDB().taxRules.find((r) => r.code === "TVA" && r.rate === 20)!;
    retirerVersionRegle(v.id, "doublon de date d'effet");
    await attendre();
    const traces = getDB().auditLogs.length;
    const avant = JSON.stringify(corbeille());

    const refus = oublierVersionRegle(v.id, "retrait confirmé");
    await attendre();
    expect(refus.ok).toBe(false);
    expect(refus.error).toContain("Oubli refusé");
    expect(JSON.stringify(corbeille())).toBe(avant);
    expect(getDB().auditLogs.length).toBe(traces);
    expect(getDB().taxRules.some((r) => r.id === v.id)).toBe(false);
  });

  it("oublier deux fois est refusé : la corbeille ne rend pas deux fois la même sortie", async () => {
    const id = tva().id;
    enregistrerVersionRegle(id, { taux: 20, dateEffet: "2027-01-01", verifie: false });
    await attendre();
    const v = getDB().taxRules.find((r) => r.code === "TVA" && r.rate === 20)!;
    retirerVersionRegle(v.id, "doublon de date d'effet");
    await attendre();
    getDB().taxRuleTrash[0]!.retireeLe = new Date(Date.now() - 120 * 86_400_000).toISOString();
    expect(oublierVersionRegle(v.id, "retrait confirmé").ok).toBe(true);
    await attendre();
    const second = oublierVersionRegle(v.id, "retrait confirmé");
    expect(second.ok).toBe(false);
    expect(second.error).toContain("inconnue dans la corbeille");
  });

  it("la phrase de trace garde le motif du retrait ET celui de l'oubli", () => {
    const e = entree(regle(), 200, "doublon de date d'effet");
    expect(phraseOubliTrace(e, " retrait confirmé ")).toBe(
      "TVA — version du 2027-01-01 (20 %) oubliée de la corbeille (retirée le " +
        e.retireeLe.slice(0, 10) +
        ", motif du retrait : doublon de date d'effet) — motif de l'oubli : retrait confirmé",
    );
    const sansDate = { ...e, regle: { ...e.regle, effectiveFrom: undefined } };
    expect(phraseOubliTrace(sansDate, "confirmé")).toContain("version sans date d'effet");
  });
});
