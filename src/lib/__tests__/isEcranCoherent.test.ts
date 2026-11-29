/**
 * P57 — l'écran Fiscalité calcule l'IS avec la même chaîne que la déclaration.
 *
 * L'écran passait les retraitements au moteur mais **ni le crédit de l'exercice
 * précédent, ni les déficits reportables** : un dossier qui avait un déficit
 * antérieur voyait à l'écran l'impôt dû d'un dossier qui n'en avait pas. La
 * déclaration IS, elle, les appliquait. Deux chiffres pour un même impôt, sur
 * deux écrans voisins.
 */
import { describe, expect, it, beforeEach } from "vitest";
import { seedDatabase } from "../seed";
import { getDB, resetDB, mutate } from "../store";
import { generateIsDeclaration } from "../actions";
import { computeTax } from "../tax";
import { trialBalance } from "../accounting";
import { entriesForExercise } from "../periods";
import { liquidationDossier, liquidationOptionsDossier } from "../liasseLiquidation";
import type { TaxDeclaration } from "../types";

const sleep = (ms = 120) => new Promise((r) => setTimeout(r, ms));
const YEAR = new Date().getFullYear();
const cid = () => getDB().companies[0].id;

/** Exercice précédent : perte de 900 000 et 318 100 de crédit reportable. */
function declarationN1(extra: Partial<TaxDeclaration> = {}): TaxDeclaration {
  return {
    id: "is-n1", companyId: cid(), taxCode: "IS", periodLabel: `Exercice ${YEAR - 1}`,
    base: 0, amount: 0, breakdown: [], status: "ready", dueDate: `${YEAR}-04-15`,
    createdAt: `${YEAR - 1}-12-31T00:00:00Z`,
    resultatFiscal: -900_000, creditReporte: 318_100, deficitsReportables: 0,
    ...extra,
  };
}

/** Vente au comptant de 5 000 000 sur l'exercice courant : le dossier devient bénéficiaire. */
async function vente5M() {
  const db = getDB();
  const fy = db.fiscalYears.find((f) => f.companyId === cid())!;
  const period = db.periods.find((p) => p.fiscalYearId === fy.id)!;
  const journal = db.journals.find((j) => j.companyId === cid())!;
  mutate((s) => {
    s.entries.push({
      id: "e-vente-5m", companyId: cid(), fiscalYearId: fy.id, periodId: period.id,
      journalId: journal.id, number: "VTE-5M", date: `${YEAR}-02-10`, label: "Vente exceptionnelle",
      reference: "FAC-5M", status: "validated", createdAt: `${YEAR}-02-10T00:00:00Z`, updatedAt: `${YEAR}-02-10T00:00:00Z`,
      lines: [
        { id: "l1", accountId: "521", label: "Banque", debit: 5_000_000, credit: 0, taxCode: null, thirdPartyId: null, analytic: null },
        { id: "l2", accountId: "706", label: "Prestations", debit: 0, credit: 5_000_000, taxCode: null, thirdPartyId: null, analytic: null },
      ],
    } as never);
  });
  await sleep();
}

function ecranIs() {
  const db = getDB();
  const entries = entriesForExercise(db.entries.filter((e) => e.companyId === cid()), String(YEAR));
  const declarations = db.taxDeclarations.filter((d) => d.companyId === cid());
  const options = liquidationOptionsDossier({
    exercise: String(YEAR),
    declarations,
    taxAdjustments: db.taxAdjustments.filter((a) => a.companyId === cid()),
  });
  return computeTax("IS", entries, db.taxRules, {
    adjustments: options.adjustments,
    creditAnterieur: options.creditAnterieur,
    deficitsReportables: options.deficitsReportables,
  })!;
}

function liasse() {
  const db = getDB();
  const entries = entriesForExercise(db.entries.filter((e) => e.companyId === cid()), String(YEAR));
  const rows = trialBalance(entries, db.accounts).map((r) => ({ code: r.code, label: r.label, debit: r.debit, credit: r.credit }));
  return liquidationDossier(rows, {
    exercise: String(YEAR),
    declarations: db.taxDeclarations.filter((d) => d.companyId === cid()),
    taxAdjustments: db.taxAdjustments.filter((a) => a.companyId === cid()),
  });
}

describe("écran Fiscalité, déclaration IS et liasse : un seul impôt dû (P57)", () => {
  beforeEach(async () => {
    resetDB();
    seedDatabase();
    await vente5M();
    mutate((s) => { s.taxDeclarations.push(declarationN1()); });
    await sleep();
  });

  it("applique le déficit antérieur au lieu de l'ignorer", () => {
    const db = getDB();
    const entries = entriesForExercise(db.entries.filter((e) => e.companyId === cid()), String(YEAR));
    // Sans la chaîne (ce que faisait l'écran) : 4 520 000 × 27 % = 1 220 400.
    const sansChaine = computeTax("IS", entries, db.taxRules, { adjustments: { reintegrations: 0, deductions: 0 } })!;
    expect(sansChaine.montant).toBe(1_220_400);

    // Avec la chaîne : (4 520 195 − 900 000) → 3 620 000 × 27 % = 977 400.
    const avec = ecranIs();
    expect(avec.montant).toBe(977_400);
    expect(avec.is!.deficitImpute).toBe(900_000);
    // L'écart que l'écran affichait avant ce lot.
    expect(sansChaine.montant - avec.montant).toBe(243_000);
  });

  it("donne le même impôt dû que la déclaration générée", async () => {
    const ecran = ecranIs();
    expect(generateIsDeclaration(cid(), String(YEAR)).ok).toBe(true);
    await sleep(150);
    const decl = getDB().taxDeclarations.filter((d) => d.taxCode === "IS" && d.periodLabel === `Exercice ${YEAR}`).at(-1)!;
    expect(decl.breakdown.find((b) => b.label === "Impôt dû (le plus élevé des deux)")!.amount).toBe(ecran.montant);
    expect(decl.resultatFiscal).toBe(3_620_000);
  });

  it("donne le même impôt dû que la liquidation de la liasse", () => {
    const ecran = ecranIs();
    const liq = liasse();
    expect(liq.impotDu).toBe(ecran.montant);
    expect(liq.deficitImpute).toBe(900_000);
    expect(liq.resultatFiscal).toBe(3_620_000);
  });

  it("impute le crédit de l'exercice précédent : même reste à payer partout", async () => {
    const ecran = ecranIs();
    expect(ecran.is!.creditAnterieur).toBe(318_100);
    // 977 400 − 520 000 d'acomptes − 318 100 de crédit = 139 300.
    expect(ecran.is!.resteAPayer).toBe(139_300);

    expect(generateIsDeclaration(cid(), String(YEAR)).ok).toBe(true);
    await sleep(150);
    const decl = getDB().taxDeclarations.filter((d) => d.taxCode === "IS" && d.periodLabel === `Exercice ${YEAR}`).at(-1)!;
    expect(decl.amount).toBe(ecran.is!.resteAPayer);
    expect(liasse().resteAPayer).toBe(ecran.is!.resteAPayer);
    // Et le crédit reportable est le même des trois côtés.
    expect(decl.creditReporte).toBe(ecran.is!.creditReporte);
    expect(liasse().creditReporte).toBe(ecran.is!.creditReporte);
  });

  it("les retraitements de l'exercice restent pris en compte une seule fois", async () => {
    const sans = ecranIs();
    mutate((s) => {
      s.taxAdjustments.push({
        id: "adj-1", companyId: cid(), exercise: String(YEAR), type: "reintegration",
        label: "Amendes et pénalités", amount: 200_000, reference: "PV-2026",
      } as never);
    });
    await sleep();
    const avec = ecranIs();
    // 3 620 195 + 200 000 = 3 820 000 → 27 % = 1 031 400 (au lieu de 977 400).
    expect(avec.montant).toBe(1_031_400);
    expect(avec.montant - sans.montant).toBe(54_000);
    // Et la liasse suit, sans double compte.
    expect(liasse().impotDu).toBe(avec.montant);
  });
});
