/**
 * P55 — l'IS porte sur **son** exercice.
 *
 * `generateIsDeclaration(companyId, "2025")` calculait l'impôt sur **toutes** les
 * écritures du dossier : un dossier tenu depuis 2026 produisait une déclaration
 * 2025 avec le chiffre d'affaires de 2026, ses acomptes et son résultat. Le
 * défaut se voyait aussi à l'écran Fiscalité, qui affichait l'IS de tout
 * l'historique sous le libellé d'un exercice choisi.
 */
import { describe, expect, it, beforeEach } from "vitest";
import { seedDatabase } from "../seed";
import { getDB, resetDB, mutate } from "../store";
import { ensureFiscalYear, generateIsDeclaration } from "../actions";
import { entriesForExercise } from "../periods";
import { computeTax } from "../tax";

const sleep = (ms = 100) => new Promise((r) => setTimeout(r, ms));
const YEAR = new Date().getFullYear();
const cid = () => getDB().companies[0].id;
const lastIs = () => getDB().taxDeclarations.filter((d) => d.taxCode === "IS").at(-1)!;
const isCount = () => getDB().taxDeclarations.filter((d) => d.taxCode === "IS").length;

/** Ouvre l'exercice demandé puis y saisit une vente au comptant de `montant`. */
async function venteSurExercice(exercice: number, montant: number) {
  ensureFiscalYear(cid(), exercice);
  await sleep();
  const db = getDB();
  const fy = db.fiscalYears.filter((f) => f.companyId === cid() && f.startDate.startsWith(String(exercice))).at(-1)!;
  const period = db.periods.find((p) => p.fiscalYearId === fy.id)!;
  const journal = db.journals.find((j) => j.companyId === cid())!;
  mutate((s) => {
    s.entries.push({
      id: `e-vente-${exercice}`, companyId: cid(), fiscalYearId: fy.id, periodId: period.id,
      journalId: journal.id, number: `VTE-${exercice}`, date: `${exercice}-01-20`,
      label: `Vente ${exercice}`, reference: `FAC-${exercice}`, status: "validated",
      createdAt: `${exercice}-01-20T00:00:00Z`, updatedAt: `${exercice}-01-20T00:00:00Z`,
      lines: [
        { id: "l1", accountId: "521", label: "Banque", debit: montant, credit: 0, taxCode: null, thirdPartyId: null, analytic: null },
        { id: "l2", accountId: "706", label: "Prestations de services", debit: 0, credit: montant, taxCode: null, thirdPartyId: null, analytic: null },
      ],
    } as never);
  });
  await sleep();
}

describe("entriesForExercise — une seule définition de l'exercice (P55)", () => {
  it("ne retient que l'année demandée, bornes comprises et sans mélange", () => {
    const entries = [
      { date: `${YEAR - 1}-12-31` }, { date: `${YEAR}-01-01` },
      { date: `${YEAR}-12-31` }, { date: `${YEAR + 1}-01-01` },
    ];
    expect(entriesForExercise(entries, String(YEAR)).map((e) => e.date)).toEqual([`${YEAR}-01-01`, `${YEAR}-12-31`]);
    expect(entriesForExercise(entries, YEAR - 1).map((e) => e.date)).toEqual([`${YEAR - 1}-12-31`]);
  });

  it("ne confond jamais deux exercices par un préfixe partiel", () => {
    // « 202 » ne doit pas ramasser 2026 : l'exercice est une année, pas un préfixe libre.
    const entries = [{ date: "2026-03-01" }, { date: "2025-03-01" }];
    expect(entriesForExercise(entries, "2026")).toHaveLength(1);
    expect(entriesForExercise(entries, "202")).toHaveLength(0);
  });
});

describe("déclaration IS — bornée à son exercice (P55)", () => {
  beforeEach(() => {
    resetDB();
    seedDatabase();
  });

  it("refuse d'établir une déclaration sur un exercice sans écriture", async () => {
    const avant = isCount();
    const r = generateIsDeclaration(cid(), String(YEAR - 1));
    expect(r.ok).toBe(false);
    expect(r.error).toContain(`Aucune écriture sur l'exercice ${YEAR - 1}`);
    expect(r.error).toContain("n'est inventé");
    await sleep();
    expect(isCount()).toBe(avant); // rien n'a été créé
  });

  it("deux exercices donnent deux impôts, jamais un cumul", async () => {
    // 2026 : le dossier de démonstration (CA 20 190 000, perte 479 805, acomptes 520 000).
    expect(generateIsDeclaration(cid(), String(YEAR)).ok).toBe(true);
    await sleep();
    const n = lastIs();
    expect(n.periodLabel).toBe(`Exercice ${YEAR}`);
    expect(n.resultatFiscal).toBe(-479_000);
    expect(n.amount).toBe(0);
    expect(n.creditReporte).toBe(318_100);

    // 2025 : une seule vente de 10 000 000, aucun acompte.
    await venteSurExercice(YEAR - 1, 10_000_000);
    expect(generateIsDeclaration(cid(), String(YEAR - 1)).ok).toBe(true);
    await sleep();
    const n1 = lastIs();
    expect(n1.periodLabel).toBe(`Exercice ${YEAR - 1}`);
    expect(n1.resultatFiscal).toBe(10_000_000);
    // Les produits de 2025 sont ceux de 2025, pas 20 190 000 + 10 000 000.
    expect(n1.breakdown.find((b) => b.label === "Produits (classes 7 et 8)")!.amount).toBe(10_000_000);
    // 27 % de 10 000 000 = 2 700 000 ; minimum de perception 1 % = 100 000.
    expect(n1.breakdown.find((b) => b.label === "Impôt dû (le plus élevé des deux)")!.amount).toBe(2_700_000);
    // Aucun acompte de 2026 ne remonte dans la déclaration 2025.
    expect(Math.abs(n1.breakdown.find((b) => b.label.startsWith("Acomptes"))?.amount ?? 0)).toBe(0);
    expect(n1.amount).toBe(2_700_000);

    // Et la déclaration 2026 n'a pas bougé.
    const n2026 = getDB().taxDeclarations.filter((d) => d.taxCode === "IS" && d.periodLabel === `Exercice ${YEAR}`).at(-1)!;
    expect(n2026.resultatFiscal).toBe(-479_000);
    expect(n2026.amount).toBe(0);
    expect(n2026.creditReporte).toBe(318_100);
  });

  it("l'audit dit sur combien d'écritures la déclaration a été établie", async () => {
    await venteSurExercice(YEAR - 1, 4_000_000);
    generateIsDeclaration(cid(), String(YEAR - 1));
    await sleep(150);
    const log = getDB().auditLogs.filter((l) => l.action === "GEN_IS").at(-1)!;
    expect(log.after).toContain("sur 1 écriture(s) de l'exercice");
    expect(log.after).toContain(`IS ${YEAR - 1} généré`);
  });

  it("l'écran Fiscalité calcule l'IS sur les écritures de l'exercice choisi", () => {
    const db = getDB();
    const entries = db.entries.filter((e) => e.companyId === cid());
    const de2026 = entriesForExercise(entries, String(YEAR));
    const de2025 = entriesForExercise(entries, String(YEAR - 1));
    expect(computeTax("IS", de2026, db.taxRules)!.montant).toBe(201_900);
    // Exercice antérieur vide : aucun montant n'est produit à l'écran non plus.
    expect(de2025).toHaveLength(0);
    expect(computeTax("IS", de2025, db.taxRules)!.montant).toBe(20_000); // forfait du minimum, sur 0 de CA
  });
});
