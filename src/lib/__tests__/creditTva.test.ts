/**
 * P39 — Le crédit de TVA d'un mois à l'autre.
 *
 * `computeTvaFiscal` savait déjà calculer un crédit (`creditReporte`) et
 * l'imputer (`creditAnterieur`), mais **rien ne le transportait** : chaque
 * déclaration repartait de zéro et un crédit de 2 500 000 constaté en juin
 * disparaissait en juillet. Ici la chaîne est réelle : la déclaration du mois
 * porte le crédit constaté, et la suivante le relit.
 */
import { describe, it, expect, beforeEach } from "vitest";
import { computeTvaFiscal, type FiscalBase } from "../fiscalite";
import { seedDatabase } from "../seed";
import { getDB, resetDB, mutate } from "../store";
import {
  generateTvaDeclaration,
  previousMonth,
  tvaCreditReporte,
  tvaPeriodLabel,
} from "../actions";
import type { JournalEntry } from "../types";

const vide = (over: Partial<FiscalBase> = {}): FiscalBase => ({
  chiffreAffaires: 0,
  produits: 0,
  charges: 0,
  resultatComptable: 0,
  tvaCollectee: 0,
  tvaDeductible: 0,
  tvaDeductibleImmo: 0,
  acomptesImpot: 0,
  ...over,
});

const sleep = (ms = 150) => new Promise((r) => setTimeout(r, ms));

const companyId = () => getDB().companies[0].id;

/** Une écriture d'achat qui rend la TVA du mois créditrice. */
function grosseTvaDeductible(companyId: string): JournalEntry {
  const db = getDB();
  const fy = db.fiscalYears.find((f) => f.companyId === companyId)!;
  const period = db.periods.find((p) => p.fiscalYearId === fy.id)!;
  const line = (accountId: string, debit: number, credit: number) => ({
    id: `${accountId}-${debit}`, accountId, label: "Achat exceptionnel", debit, credit,
    taxCode: null, thirdPartyId: null, analytic: null,
  });
  return {
    id: "e-tva-credit",
    companyId,
    fiscalYearId: fy.id,
    periodId: period.id,
    journalId: db.journals[0].id,
    number: "AC-9001",
    date: `${fy.startDate.slice(0, 4)}-06-15`,
    reference: "FF-9001",
    label: "Achat exceptionnel (TVA déductible)",
    sourceDocumentId: null,
    authorId: db.users[0].id,
    validatorId: null,
    status: "validated",
    lines: [line("6021", 5_000_000, 0), line("4452", 5_000_000, 0), line("4011", 0, 10_000_000)],
    attachmentDocIds: [],
    createdAt: "2026-06-15T00:00:00Z",
    updatedAt: "2026-06-15T00:00:00Z",
  };
}

describe("P39 > arithmétique du crédit de TVA", () => {
  it("un mois bénéficiaire paie la TVA nette, sans crédit", () => {
    const t = computeTvaFiscal(vide({ chiffreAffaires: 10_000_000, tvaCollectee: 1_800_000, tvaDeductible: 1_000_000 }), { rate: 18 });
    expect(t.aPayer).toBe(800_000);
    expect(t.creditReporte).toBe(0);
  });

  it("un mois créditeur ne paie rien et reporte l'excédent", () => {
    const t = computeTvaFiscal(vide({ tvaCollectee: 500_000, tvaDeductible: 800_000 }), { rate: 18 });
    expect(t.aPayer).toBe(0);
    expect(t.creditReporte).toBe(300_000);
  });

  it("le crédit antérieur s'impute avant de conclure", () => {
    const t = computeTvaFiscal(
      vide({ tvaCollectee: 1_000_000, tvaDeductible: 400_000 }),
      { rate: 18, creditAnterieur: 900_000 },
    );
    expect(t.aPayer).toBe(0); // 600 000 de net, 900 000 de crédit
    expect(t.creditReporte).toBe(300_000);
    expect(t.net).toBe(-300_000);
  });

  it("chaque euro de crédit n'est imputé qu'une fois, sur trois périodes", () => {
    const an1 = computeTvaFiscal(vide({ tvaCollectee: 500_000, tvaDeductible: 800_000 }), { rate: 18 });
    expect(an1.creditReporte).toBe(300_000);

    const an2 = computeTvaFiscal(
      vide({ tvaCollectee: 1_000_000, tvaDeductible: 900_000 }),
      { rate: 18, creditAnterieur: an1.creditReporte },
    );
    expect(an2.aPayer).toBe(0);
    expect(an2.creditReporte).toBe(200_000);

    const an3 = computeTvaFiscal(
      vide({ tvaCollectee: 1_000_000, tvaDeductible: 900_000 }),
      { rate: 18, creditAnterieur: an2.creditReporte },
    );
    expect(an3.aPayer).toBe(0);
    expect(an3.creditReporte).toBe(100_000);

    const an4 = computeTvaFiscal(
      vide({ tvaCollectee: 1_000_000, tvaDeductible: 900_000 }),
      { rate: 18, creditAnterieur: an3.creditReporte },
    );
    expect(an4.creditReporte).toBe(0);
    expect(an4.aPayer).toBe(0); // le crédit couvre exactement le net
  });
});

describe("P39 > périodes et relecture du crédit", () => {
  it("nomme les périodes à la française et enjambe le changement d'année", () => {
    expect(tvaPeriodLabel(2026, 10)).toBe("novembre 2026");
    expect(tvaPeriodLabel(2027, 0)).toBe("janvier 2027");
    expect(previousMonth(2026, 0)).toEqual({ year: 2025, month: 11 });
    expect(previousMonth(2026, 5)).toEqual({ year: 2026, month: 4 });
  });

  it("sans déclaration antérieure, le crédit reporté vaut zéro", () => {
    resetDB();
    seedDatabase();
    expect(tvaCreditReporte(companyId(), 2026, 6)).toBe(0);
  });
});

describe("P39 > la déclaration transmet le crédit", () => {
  beforeEach(() => {
    resetDB();
    seedDatabase();
  });

  it("un mois créditeur déclare 0 à payer et stocke le crédit", async () => {
    const cid = companyId();
    mutate((s) => { s.entries.push(grosseTvaDeductible(cid)); });
    await sleep(); // `mutate` est asynchrone : on attend que l'écriture soit en base
    const r = generateTvaDeclaration(cid, { year: 2026, month: 5 }); // juin
    expect(r.ok).toBe(true);
    await sleep();
    const decl = getDB().taxDeclarations.filter((d) => d.taxCode === "TVA").at(-1)!;
    expect(decl.periodLabel).toBe("juin 2026");
    expect(decl.amount).toBe(0);
    expect(decl.creditAnterieur).toBe(0);
    expect(decl.creditReporte).toBe(2_526_668); // 1 160 868 + 5 000 000 de déductible − 3 634 200
  });

  it("le mois suivant impute ce crédit, puis le mois d'après le reliquat", async () => {
    const cid = companyId();
    const extra = grosseTvaDeductible(cid);
    mutate((s) => { s.entries.push(extra); });
    await sleep();
    generateTvaDeclaration(cid, { year: 2026, month: 5 });
    await sleep();

    // L'achat exceptionnel n'existe que sur juin : juillet revient à la TVA du dossier.
    mutate((s) => { s.entries = s.entries.filter((e) => e.id !== extra.id); });
    await sleep();
    generateTvaDeclaration(cid, { year: 2026, month: 6 });
    await sleep();
    const juillet = getDB().taxDeclarations.filter((d) => d.taxCode === "TVA").at(-1)!;
    expect(juillet.periodLabel).toBe("juillet 2026");
    expect(juillet.creditAnterieur).toBe(2_526_668);
    expect(juillet.amount).toBe(0); // 2 473 332 de net, 2 526 668 de crédit
    expect(juillet.creditReporte).toBe(53_336);

    generateTvaDeclaration(cid, { year: 2026, month: 7 });
    await sleep();
    const aout = getDB().taxDeclarations.filter((d) => d.taxCode === "TVA").at(-1)!;
    expect(aout.periodLabel).toBe("août 2026");
    expect(aout.creditAnterieur).toBe(53_336);
    expect(aout.amount).toBe(2_419_996); // 2 473 332 − 53 336
    expect(aout.creditReporte).toBe(0);
  });

  it("relit le crédit d'une déclaration antérieure qui ne portait que le breakdown", async () => {
    const cid = companyId();
    mutate((s) => {
      s.taxDeclarations.push({
        id: "decl-legacy", companyId: cid, taxCode: "TVA", periodLabel: "mai 2026",
        base: 0, amount: 0,
        breakdown: [{ label: "Crédit de TVA à reporter", amount: 120_000, rule: "TVA", source: "seed" }],
        status: "ready", dueDate: "2026-06-15", createdAt: "2026-06-01T00:00:00Z",
      });
    });
    await sleep();
    expect(tvaCreditReporte(cid, 2026, 5)).toBe(120_000);
  });
});
