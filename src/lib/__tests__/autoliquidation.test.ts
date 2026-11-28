/**
 * P35 — L'autoliquidation : deux comptes, deux rôles, jamais un seul.
 *
 * Un achat intracommunautaire ne porte pas de TVA facturée : c'est l'acheteur
 * qui la doit **et** qui la déduit. Les deux mouvements vont ensemble, du même
 * montant — une dette (4456) et une déduction (4452). Les compter une seule fois,
 * ou ne pas les comptabiliser du tout, ne change pas la trésorerie mais rend la
 * déclaration muette sur une opération qui a bien eu lieu.
 *
 * Le point de conception : on ne **devine** pas qu'un achat est
 * intracommunautaire. La ligne le déclare par son code taxe (`AUTOLIQ`), comme
 * partout ailleurs dans ce produit.
 */
import { describe, it, expect, beforeEach } from "vitest";
import {
  AUTOLIQ_TAX_CODES, AUTOLIQ_DUE_ACCOUNT, AUTOLIQ_DEDUCTIBLE_ACCOUNT,
  rateFromAutoliqCode, isPurchaseAccount, autoliquidationStatus, autoliquidationLines, autoliquidationSummary,
} from "../autoliquidation";
import { CHART_OF_ACCOUNTS } from "../chartOfAccounts";
import { bookAutoliquidation } from "../actions";
import { getDB, resetDB, mutate } from "../store";
import type { JournalEntry } from "../types";

type Line = Partial<JournalEntry["lines"][number]>;

const entry = (number: string, lines: Line[]): JournalEntry =>
  ({
    id: number, number, journalId: "j", companyId: "c", date: "2026-03-31", label: number,
    reference: number, status: "validated", updatedAt: "2026-03-31T00:00:00Z",
    lines: lines.map((l, i) => ({
      id: `${number}-${i}`, accountId: "601", label: "", debit: 0, credit: 0,
      taxCode: null, thirdPartyId: null, analytic: null, ...l,
    })),
  }) as unknown as JournalEntry;

const sleep = (ms = 150) => new Promise((r) => setTimeout(r, ms));

describe("Autoliquidation — codes et comptes", () => {
  it("ne reconnaît comme autoliquidation que ses propres codes", () => {
    expect(rateFromAutoliqCode("AUTOLIQ")).toBe(18);
    expect(rateFromAutoliqCode(" autoliq9 ")).toBe(9);
    expect(rateFromAutoliqCode("AUTOLIQ_18")).toBe(18);
    expect(rateFromAutoliqCode("TVA18")).toBeNull();
    expect(rateFromAutoliqCode(null)).toBeNull();
    // Un code de TVA ordinaire n'est pas un code d'autoliquidation : 18 % de TVA
    // facturée et 18 % autoliquidés ne se comptabilisent pas sur les mêmes comptes.
    expect(Object.keys(AUTOLIQ_TAX_CODES).every((c) => c.startsWith("AUTOLIQ"))).toBe(true);
  });

  it("les deux comptes employés existent au plan, avec leur rôle", () => {
    const byCode = new Map(CHART_OF_ACCOUNTS.map((a) => [a.code, a]));
    expect(byCode.get(AUTOLIQ_DUE_ACCOUNT)?.label).toContain("TVA transférée");
    expect(byCode.get(AUTOLIQ_DEDUCTIBLE_ACCOUNT)?.label).toContain("récupérable sur achats");
    expect(AUTOLIQ_DUE_ACCOUNT).not.toBe(AUTOLIQ_DEDUCTIBLE_ACCOUNT);
  });

  it("distingue un compte d'achat d'un compte d'État", () => {
    expect(isPurchaseAccount("601")).toBe(true);
    expect(isPurchaseAccount("2451")).toBe(true);
    expect(isPurchaseAccount("4456")).toBe(false);
    expect(isPurchaseAccount("4431")).toBe(false);
  });
});

describe("Autoliquidation — les deux lignes", () => {
  it("produit une dette et une déduction du même montant, équilibrées", () => {
    const lines = autoliquidationLines(18_000);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatchObject({ accountId: AUTOLIQ_DEDUCTIBLE_ACCOUNT, debit: 18_000, credit: 0 });
    expect(lines[1]).toMatchObject({ accountId: AUTOLIQ_DUE_ACCOUNT, debit: 0, credit: 18_000 });
    const debit = lines.reduce((s, l) => s + l.debit, 0);
    const credit = lines.reduce((s, l) => s + l.credit, 0);
    expect(debit).toBe(credit);
  });

  it("n'invente aucune ligne pour un montant nul", () => {
    expect(autoliquidationLines(0)).toEqual([]);
    expect(autoliquidationLines(-5)).toEqual([]);
  });
});

describe("Autoliquidation — état d'une écriture", () => {
  const achat = entry("AC-1", [
    { accountId: "601", debit: 100_000, taxCode: "AUTOLIQ" },
    { accountId: "4011", credit: 100_000 },
  ]);

  it("déclare ce qui est dû et ce qui manque", () => {
    const s = autoliquidationStatus(achat);
    expect(s).toMatchObject({ required: true, base: 100_000, rate: 18, montant: 18_000, booked: 0, missing: 18_000, neutral: false });
  });

  it("une fois les deux lignes posées, la neutralité est atteinte", () => {
    const comptabilise = entry("AC-1", [
      { accountId: "601", debit: 100_000, taxCode: "AUTOLIQ" },
      { accountId: "4452", debit: 18_000 },
      { accountId: "4456", credit: 18_000 },
      { accountId: "4011", credit: 100_000 },
    ]);
    const s = autoliquidationStatus(comptabilise);
    expect(s).toMatchObject({ required: true, montant: 18_000, booked: 18_000, missing: 0, neutral: true });
  });

  it("signale une autoliquidation comptabilisée pour un montant faux", () => {
    const faux = entry("AC-2", [
      { accountId: "601", debit: 100_000, taxCode: "AUTOLIQ" },
      { accountId: "4452", debit: 15_000 },
      { accountId: "4456", credit: 15_000 },
      { accountId: "4011", credit: 100_000 },
    ]);
    const s = autoliquidationStatus(faux);
    expect(s.booked).toBe(15_000);
    expect(s.missing).toBe(3_000);
    expect(s.neutral).toBe(false);
  });

  it("ne suppose rien d'un achat sans code", () => {
    const ordinaire = entry("AC-3", [
      { accountId: "601", debit: 100_000, taxCode: "TVA18" },
      { accountId: "4452", debit: 18_000 },
      { accountId: "4011", credit: 118_000 },
    ]);
    expect(autoliquidationStatus(ordinaire).required).toBe(false);
  });

  it("additionne plusieurs taux dans la même écriture", () => {
    const mixte = entry("AC-4", [
      { accountId: "601", debit: 100_000, taxCode: "AUTOLIQ18" },
      { accountId: "605", debit: 50_000, taxCode: "AUTOLIQ9" },
      { accountId: "4011", credit: 150_000 },
    ]);
    const s = autoliquidationStatus(mixte);
    expect(s.base).toBe(150_000);
    expect(s.montant).toBe(22_500);
    expect(s.rate).toBeNull();
  });
});

describe("Autoliquidation — synthèse", () => {
  it("compte, additionne et classe les écritures incomplètes", () => {
    const a = entry("AC-10", [{ accountId: "601", debit: 100_000, taxCode: "AUTOLIQ" }, { accountId: "4011", credit: 100_000 }]);
    const b = entry("AC-11", [
      { accountId: "601", debit: 200_000, taxCode: "AUTOLIQ" },
      { accountId: "4452", debit: 36_000 },
      { accountId: "4456", credit: 36_000 },
      { accountId: "4011", credit: 200_000 },
    ]);
    const c = entry("AC-12", [{ accountId: "601", debit: 50_000, taxCode: "AUTOLIQ" }, { accountId: "4011", credit: 50_000 }]);
    const sum = autoliquidationSummary([a, b, c]);
    expect(sum.count).toBe(3);
    expect(sum.montant).toBe(63_000);
    expect(sum.booked).toBe(36_000);
    expect(sum.missing).toBe(27_000);
    // La plus grosse incomplétude d'abord : 18 000 (AC-10) avant 9 000 (AC-12).
    expect(sum.incomplete.map((l) => l.number)).toEqual(["AC-10", "AC-12"]);
  });
});

describe("Autoliquidation — l'action de comptabilisation", () => {
  beforeEach(() => resetDB());

  function seedAchat(companyId: string): string {
    const db = getDB();
    const year = db.fiscalYears.find((y) => y.companyId === companyId) || db.fiscalYears[0];
    const period = db.periods.find((p) => p.companyId === companyId && p.fiscalYearId === year.id) || db.periods[0];
    const id = "entry-autoliq-test";
    mutate((s) => {
      s.entries.push({
        id, companyId, fiscalYearId: year.id, periodId: period.id, journalId: s.journals[0].id,
        number: "ACQ-900", date: period.startDate.slice(0, 10), reference: "FA-UE-1",
        label: "Achat intracommunautaire", sourceDocumentId: null, authorId: s.users[0].id,
        validatorId: null, status: "validated",
        lines: [
          { id: "l1", accountId: "601", label: "Achat HT", debit: 100_000, credit: 0, taxCode: "AUTOLIQ", thirdPartyId: null, analytic: null },
          { id: "l2", accountId: "4011", label: "Fournisseur", debit: 0, credit: 100_000, taxCode: null, thirdPartyId: null, analytic: null },
        ],
        attachmentDocIds: [], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      } as never);
    });
    return id;
  }

  it("pose les deux lignes, garde l'équilibre et laisse une trace", async () => {
    const companyId = getDB().companies[0].id;
    const id = seedAchat(companyId);
    await sleep();

    const auditAvant = getDB().auditLogs.length;
    const r = bookAutoliquidation(id);
    expect(r.ok).toBe(true);
    expect(r.montant).toBe(18_000);
    await sleep();

    const after = getDB().entries.find((e) => e.id === id)!;
    const debit = after.lines.reduce((s, l) => s + l.debit, 0);
    const credit = after.lines.reduce((s, l) => s + l.credit, 0);
    expect(debit).toBe(credit);
    expect(after.lines).toHaveLength(4);
    expect(after.lines.filter((l) => l.accountId === "4456")[0].credit).toBe(18_000);
    expect(after.lines.filter((l) => l.accountId === "4452")[0].debit).toBe(18_000);

    const trace = getDB().auditLogs[0];
    expect(getDB().auditLogs.length).toBeGreaterThan(auditAvant);
    expect(trace.action).toBe("AUTOLIQ");
    expect(trace.after).toContain("18");
  });

  it("refuse de comptabiliser deux fois la même autoliquidation", async () => {
    const companyId = getDB().companies[0].id;
    const id = seedAchat(companyId);
    await sleep();
    expect(bookAutoliquidation(id).ok).toBe(true);
    await sleep();

    const second = bookAutoliquidation(id);
    expect(second.ok).toBe(false);
    expect(second.error).toContain("déjà comptabilisée");
    const entryNow = getDB().entries.find((e) => e.id === id)!;
    expect(entryNow.lines.filter((l) => l.accountId === "4456")).toHaveLength(1);
  });

  it("refuse une écriture qui ne déclare aucune autoliquidation", async () => {
    const db = getDB();
    const companyId = db.companies[0].id;
    const id = seedAchat(companyId);
    await sleep();
    mutate((s) => {
      const target = s.entries.find((e) => e.id === id)!;
      target.lines[0].taxCode = "TVA18";
    });
    await sleep();
    const r = bookAutoliquidation(id);
    expect(r.ok).toBe(false);
    expect(r.error).toContain("AUTOLIQ");
  });
});
