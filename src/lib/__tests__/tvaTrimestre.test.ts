/**
 * P48 — la TVA se déclare aussi au trimestre.
 *
 * La périodicité était une convention implicite (mensuelle) : rien dans le
 * dossier ne la portait, et `resolveTvaPeriode` n'existait pas. Un contribuable
 * au régime trimestriel devait déposer douze déclarations ou en fabriquer une
 * à la main. Ici la périodicité est une **donnée du dossier**, auditée, et le
 * découpage en découle.
 */
import { describe, expect, it, beforeEach } from "vitest";
import { seedDatabase } from "../seed";
import { getDB, resetDB, mutate } from "../store";
import {
  generateTvaDeclaration,
  resolveTvaPeriode,
  setCompanyTvaPeriodicite,
  tvaCreditDePeriode,
} from "../actions";
import { entriesForQuarter, quarterOf } from "../periods";
import { computeIsFiscal, EMPTY_FISCAL_BASE } from "../fiscalite";

const sleep = (ms = 120) => new Promise((r) => setTimeout(r, ms));
const companyId = () => getDB().companies[0].id;
const lastTva = () => getDB().taxDeclarations.filter((d) => d.taxCode === "TVA").at(-1)!;

describe("quarterOf / entriesForQuarter", () => {
  it("range chaque mois dans un seul trimestre", () => {
    expect([0, 1, 2].map(quarterOf)).toEqual([1, 1, 1]);
    expect([3, 4, 5].map(quarterOf)).toEqual([2, 2, 2]);
    expect([6, 7, 8].map(quarterOf)).toEqual([3, 3, 3]);
    expect([9, 10, 11].map(quarterOf)).toEqual([4, 4, 4]);
  });

  it("ne retient que les trois mois du trimestre", () => {
    const entries = ["2026-01-05", "2026-03-31", "2026-04-01", "2025-02-10", "2026-12-31"].map((date) => ({ date }));
    expect(entriesForQuarter(entries, 2026, 1).map((e) => e.date)).toEqual(["2026-01-05", "2026-03-31"]);
    expect(entriesForQuarter(entries, 2026, 2).map((e) => e.date)).toEqual(["2026-04-01"]);
    expect(entriesForQuarter(entries, 2026, 4).map((e) => e.date)).toEqual(["2026-12-31"]);
    expect(entriesForQuarter(entries, 2025, 1).map((e) => e.date)).toEqual(["2025-02-10"]);
  });
});

describe("resolveTvaPeriode — le calendrier déclaratif", () => {
  it("découpe au mois quand le dossier est mensuel", () => {
    const p = resolveTvaPeriode("mensuelle", { year: 2026, month: 10 });
    expect(p.label).toBe("novembre 2026");
    expect(p.previousLabel).toBe("octobre 2026");
    expect(p.months).toEqual([10]);
    expect(p.dueDate).toBe("2026-12-15");
  });

  it("découpe au trimestre et nomme la période précédente, même au changement d'année", () => {
    const q1 = resolveTvaPeriode("trimestrielle", { year: 2026, quarter: 1 });
    expect(q1.label).toBe("T1 2026");
    expect(q1.previousLabel).toBe("T4 2025");
    expect(q1.months).toEqual([0, 1, 2]);
    expect(q1.dueDate).toBe("2026-04-15");

    const q4 = resolveTvaPeriode("trimestrielle", { year: 2026, quarter: 4 });
    expect(q4.previousLabel).toBe("T3 2026");
    expect(q4.dueDate).toBe("2027-01-15");
  });

  it("déduit le trimestre d'un mois sans jamais sortir de l'année", () => {
    expect(resolveTvaPeriode("trimestrielle", { year: 2026, month: 1 }).label).toBe("T1 2026");
    expect(resolveTvaPeriode("trimestrielle", { year: 2026, month: 11 }).label).toBe("T4 2026");
    expect(resolveTvaPeriode("trimestrielle", { year: 2026, month: 7 }).label).toBe("T3 2026");
  });
});

describe("la périodicité est une donnée du dossier", () => {
  beforeEach(() => {
    resetDB();
    seedDatabase();
  });

  it("passe le dossier en trimestriel, avec audit, et refuse une valeur inconnue", async () => {
    const cid = companyId();
    expect(getDB().companies[0].tvaPeriodicity ?? "mensuelle").toBe("mensuelle");
    const r = setCompanyTvaPeriodicite(cid, "trimestrielle");
    expect(r.ok).toBe(true);
    await sleep();
    expect(getDB().companies[0].tvaPeriodicity).toBe("trimestrielle");
    const log = getDB().auditLogs.filter((l) => l.action === "COMPANY_TVA_PERIODICITE").at(-1)!;
    expect(JSON.stringify(log.after)).toContain("mensuelle → trimestrielle");

    const bad = setCompanyTvaPeriodicite(cid, "annuelle" as never);
    expect(bad.ok).toBe(false);
    expect(getDB().companies[0].tvaPeriodicity).toBe("trimestrielle");
  });
});

describe("déclarations trimestrielles", () => {
  beforeEach(() => {
    resetDB();
    seedDatabase();
    setCompanyTvaPeriodicite(companyId(), "trimestrielle");
  });

  it("les quatre trimestres totalisent la TVA annuelle du dossier", async () => {
    const cid = companyId();
    const year = new Date().getFullYear();
    let total = 0;
    const labels: string[] = [];
    for (const q of [1, 2, 3, 4] as const) {
      const r = generateTvaDeclaration(cid, { year, quarter: q });
      expect(r.ok).toBe(true);
      await sleep(60);
      const decl = lastTva();
      labels.push(decl.periodLabel);
      total += decl.amount;
    }
    expect(labels).toEqual([`T1 ${year}`, `T2 ${year}`, `T3 ${year}`, `T4 ${year}`]);
    expect(total).toBe(2_473_332);
  });

  it("une déclaration trimestrielle porte trois mois et son échéance de trimestre", async () => {
    const cid = companyId();
    const year = new Date().getFullYear();
    generateTvaDeclaration(cid, { year, quarter: 1 });
    await sleep(60);
    const t1 = lastTva();
    expect(t1.periodLabel).toBe(`T1 ${year}`);
    expect(t1.dueDate).toBe(`${year}-04-15`);
    // T1 : CA de janvier + février + mars, pas celui de l'année.
    expect(t1.base).toBe(2_290_000 + 1_430_000 + 1_510_000);
    expect(t1.breakdown.some((b) => b.label.startsWith("Aucune écriture"))).toBe(false);
  });

  it("le crédit d'un trimestre s'impute sur le suivant", async () => {
    const cid = companyId();
    const year = new Date().getFullYear();
    // Un achat exceptionnel en mars rend T1 créditeur.
    const db = getDB();
    const fy = db.fiscalYears.find((f) => f.companyId === cid)!;
    const period = db.periods.find((p) => p.fiscalYearId === fy.id)!;
    const line = (accountId: string, debit: number, credit: number) => ({ id: `${accountId}-${debit}`, accountId, label: "Achat exceptionnel", debit, credit, taxCode: null, thirdPartyId: null, analytic: null });
    mutate((store) => {
      store.entries.push({
        id: "e-tva-t1", companyId: cid, fiscalYearId: fy.id, periodId: period.id,
        journalId: db.journals[0].id, number: "AC-9101", date: `${year}-03-15`, reference: "FF-9101",
        label: "Achat exceptionnel (TVA déductible)", sourceDocumentId: null, authorId: db.users[0].id,
        validatorId: null, status: "validated",
        lines: [line("6021", 5_000_000, 0), line("4452", 5_000_000, 0), line("4011", 0, 10_000_000)],
        attachmentDocIds: [], createdAt: `${year}-03-15T00:00:00Z`, updatedAt: `${year}-03-15T00:00:00Z`,
      });
    });
    await sleep();

    generateTvaDeclaration(cid, { year, quarter: 1 });
    await sleep(80);
    const t1 = lastTva();
    expect(t1.periodLabel).toBe(`T1 ${year}`);
    expect(t1.amount).toBe(0);
    expect(t1.creditReporte).toBeGreaterThan(0);

    generateTvaDeclaration(cid, { year, quarter: 2 });
    await sleep(80);
    const t2 = lastTva();
    expect(t2.periodLabel).toBe(`T2 ${year}`);
    expect(t2.creditAnterieur).toBe(t1.creditReporte ?? 0);
    expect(t2.amount).toBe(0);
    // Chaque franc de crédit n'est imputé qu'une fois : le report diminue du net de T2.
    expect(t2.creditReporte ?? 0).toBeLessThan(t1.creditReporte ?? 0);
    expect(tvaCreditDePeriode(cid, `T1 ${year}`)).toBe(t1.creditReporte ?? 0);
  });

  it("un trimestre sans écriture se déclare « néant », en le disant", async () => {
    const cid = companyId();
    generateTvaDeclaration(cid, { year: 2031, quarter: 2 });
    await sleep(80);
    const decl = lastTva();
    expect(decl.periodLabel).toBe("T2 2031");
    expect(decl.amount).toBe(0);
    expect(decl.breakdown.some((b) => b.label.startsWith("Aucune écriture comptabilisée"))).toBe(true);
  });

  it("un dossier mensuel déclare toujours des mois, même si on demande un trimestre", async () => {
    setCompanyTvaPeriodicite(companyId(), "mensuelle");
    await sleep(80);
    const cid = companyId();
    expect(getDB().companies[0].tvaPeriodicity).toBe("mensuelle");
    const year = new Date().getFullYear();
    generateTvaDeclaration(cid, { year, month: 0 });
    await sleep(60);
    const decl = lastTva();
    expect(decl.periodLabel).toBe(`janvier ${year}`);
    // Le 15 février 2026 tombe un dimanche : l'échéance est reportée au lundi.
    expect(decl.dueDate).toBe("2026-02-16");
  });
});

describe("rien d'autre ne bouge", () => {
  it("la liquidation IS reste indifférente à la périodicité TVA", () => {
    const is = computeIsFiscal(-479_805, { ...EMPTY_FISCAL_BASE, chiffreAffaires: 20_190_000, acomptesImpot: 520_000 });
    expect(is.impotDu).toBe(201_900);
    expect(is.creditReporte).toBe(318_100);
  });
});
