/**
 * P59 — la TVA peut être juste en montant et fausse en base.
 *
 * Une facture à 9 % déclarée en 18 % laisse le total inchangé : `tva-somme`
 * (P50) ne voit rien. Or c'est la **base** que l'administration rapproche, et
 * une déclaration dont la ventilation ne correspond pas aux écritures est
 * indéfendable — même payée au bon montant.
 */
import { describe, expect, it, beforeEach } from "vitest";
import { seedDatabase } from "../seed";
import { getDB, resetDB, mutate } from "../store";
import { fiscalChecksPourDossier } from "../fiscalCoherence";
import { generateTvaDeclaration } from "../actions";
import type { JournalEntry } from "../types";

const sleep = (ms = 120) => new Promise((r) => setTimeout(r, ms));
const YEAR = new Date().getFullYear();
const MOIS = 2; // mars
const cid = () => getDB().companies[0].id;

const vente = (id: string, montant: number, taux: 18 | 9, date: string): JournalEntry => {
  const tva = Math.round(montant * (taux / 100));
  return {
    id, companyId: cid(), fiscalYearId: "fy", periodId: "p",
    journalId: "j", number: id.toUpperCase(), date, label: `Vente ${taux} %`,
    reference: id, status: "validated", createdAt: `${date}T00:00:00Z`, updatedAt: `${date}T00:00:00Z`,
    lines: [
      { id: `${id}-d`, accountId: "4111", label: "Client", debit: montant + tva, credit: 0, taxCode: null, thirdPartyId: null, analytic: null },
      { id: `${id}-c`, accountId: "701", label: "Ventes", debit: 0, credit: montant, taxCode: taux === 9 ? "TVA9" : "TVA18", thirdPartyId: null, analytic: null },
      { id: `${id}-t`, accountId: "4431", label: "TVA collectée", debit: 0, credit: tva, taxCode: null, thirdPartyId: null, analytic: null },
    ],
  } as never;
};

/** Dossier ramené à un seul exercice : une vente à 18 % (1 000 000) et une à 9 % (300 000). */
async function dossierDeuxTaux() {
  mutate((s) => {
    s.taxDeclarations = s.taxDeclarations.filter((d) => d.companyId !== cid());
    s.entries = s.entries.filter((e) => e.companyId !== cid());
    s.entries.push(
      vente("fa-18", 1_000_000, 18, `${YEAR}-03-05`),
      vente("fa-9", 300_000, 9, `${YEAR}-03-20`),
    );
  });
  await sleep();
}

function controle() {
  const db = getDB();
  const c = db.companies[0];
  return fiscalChecksPourDossier({
    company: { id: c.id, name: c.name, tvaPeriodicity: c.tvaPeriodicity },
    entries: db.entries.filter((e) => e.companyId === c.id),
    accounts: db.accounts,
    declarations: db.taxDeclarations.filter((d) => d.companyId === c.id),
    taxAdjustments: [],
    tvaRate: 18,
    exercise: String(YEAR),
  });
}

const base18 = (d: { breakdown: { label: string; amount: number }[] }) =>
  d.breakdown.find((b) => b.label === "Base HT Taux 18 %")?.amount ?? 0;
const base9 = (d: { breakdown: { label: string; amount: number }[] }) =>
  d.breakdown.find((b) => b.label === "Base HT Taux 9 %")?.amount ?? 0;

describe("contrôle de ventilation par taux (P59)", () => {
  beforeEach(async () => {
    resetDB();
    seedDatabase();
    await dossierDeuxTaux();
  });

  it("dit qu'il n'y a rien à rapprocher quand la déclaration ne ventile pas", async () => {
    // Une déclaration qui ne porte aucune ligne « Base HT … » (les anciennes
    // déclarations, ou un dépôt réduit au montant) n'est pas un écart.
    mutate((s) => {
      s.taxDeclarations.push({
        id: "d-sans-ventilation", companyId: cid(), taxCode: "TVA", periodLabel: `mars ${YEAR}`,
        base: 1_300_000, amount: 207_000,
        breakdown: [{ label: "TVA collectée (compte 443)", amount: 207_000 }],
        status: "ready", dueDate: `${YEAR}-04-15`, createdAt: `${YEAR}-04-01T00:00:00Z`,
      } as never);
    });
    await sleep();
    const v = controle().checks.find((c) => c.id === "tva-ventilation")!;
    expect(v.status).toBe("info");
    expect(v.detail).toContain("ne détaille pas sa ventilation");
  });

  it("dit qu'il n'y a rien à rapprocher sans aucune déclaration", () => {
    const v = controle().checks.find((c) => c.id === "tva-ventilation")!;
    expect(v.status).toBe("info");
    expect(v.detail).toContain("Aucune déclaration TVA sur l'exercice");
  });

  it("conforme quand les bases déclarées sont celles des écritures", async () => {
    generateTvaDeclaration(cid(), { year: YEAR, month: MOIS });
    await sleep(150);
    const decl = getDB().taxDeclarations.filter((d) => d.taxCode === "TVA").at(-1)!;
    expect(base18(decl)).toBe(1_000_000);
    expect(base9(decl)).toBe(300_000);

    const v = controle().checks.find((c) => c.id === "tva-ventilation")!;
    expect(v.status).toBe("ok");
    expect(v.expected).toBe(1_300_000);
    expect(v.actual).toBe(1_300_000);
    expect(v.diff).toBe(0);
  });

  it("critique quand la base est répartie sur les mauvais taux, même à montant juste", async () => {
    generateTvaDeclaration(cid(), { year: YEAR, month: MOIS });
    await sleep(150);
    const avant = controle();
    const montantTva = avant.checks.find((c) => c.id === "tva-somme")!;
    expect(montantTva.status).toBe("ok");

    // On déplace 200 000 de base du 9 % vers le 18 %, sans toucher aux montants.
    mutate((s) => {
      const d = s.taxDeclarations.filter((x) => x.taxCode === "TVA").at(-1)!;
      const b18 = d.breakdown.find((b) => b.label === "Base HT Taux 18 %")!;
      const b9 = d.breakdown.find((b) => b.label === "Base HT Taux 9 %")!;
      b18.amount += 200_000;
      b9.amount -= 200_000;
    });
    await sleep();

    const apres = controle();
    const v = apres.checks.find((c) => c.id === "tva-ventilation")!;
    expect(v.status).toBe("critical");
    // Le total ne bouge pas : seule la répartition est fausse.
    expect(v.diff).toBe(0);
    expect(v.detail).toContain("Taux 18 % déclaré 1200000 / ventilé 1000000 (+200000)");
    expect(v.detail).toContain("Taux 9 % déclaré 100000 / ventilé 300000 (-200000)");
    expect(v.detail).toContain("la TVA peut être juste et la base fausse");
    // Et le contrôle de montant reste conforme : c'est bien un angle mort comblé.
    expect(apres.checks.find((c) => c.id === "tva-somme")!.status).toBe("ok");
  });

  it("critique quand une tranche entière manque à la déclaration", async () => {
    generateTvaDeclaration(cid(), { year: YEAR, month: MOIS });
    await sleep(150);
    mutate((s) => {
      const d = s.taxDeclarations.filter((x) => x.taxCode === "TVA").at(-1)!;
      d.breakdown = d.breakdown.filter((b) => b.label !== "Base HT Taux 9 %");
    });
    await sleep();

    const v = controle().checks.find((c) => c.id === "tva-ventilation")!;
    expect(v.status).toBe("critical");
    expect(v.detail).toContain("Taux 9 % déclaré 0 / ventilé 300000 (-300000)");
    expect(v.actual).toBe(1_000_000);
    expect(v.expected).toBe(1_300_000);
    expect(v.diff).toBe(-300_000);
  });

  it("ne compte que les périodes déclarées : une déclaration mensuelle n'est pas jugée sur l'année", async () => {
    // Une seconde vente à 18 % en avril, non déclarée : elle ne doit pas entrer
    // dans les bases attendues de la déclaration de mars.
    mutate((s) => { s.entries.push(vente("fa-avril", 5_000_000, 18, `${YEAR}-04-10`)); });
    await sleep();
    generateTvaDeclaration(cid(), { year: YEAR, month: MOIS });
    await sleep(150);

    const v = controle().checks.find((c) => c.id === "tva-ventilation")!;
    expect(v.status).toBe("ok");
    expect(v.expected).toBe(1_300_000); // et non 6 300 000
  });
});
