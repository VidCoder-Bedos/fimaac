/**
 * P58 — un exercice comptable n'est pas forcément l'année civile.
 *
 * Tout le produit identifiait un exercice par son année : les écritures étaient
 * filtrées sur le préfixe `AAAA`, les mois de TVA lus dans l'année civile. Un
 * exercice décalé (1er juillet → 30 juin) perdait donc la moitié de ses pièces
 * et de ses déclarations, sans que rien ne le signale.
 */
import { describe, expect, it, beforeEach } from "vitest";
import { seedDatabase } from "../seed";
import { getDB, resetDB, mutate } from "../store";
import {
  anneeExercice, entriesDeExercice, exerciceDe, libelleExercice,
} from "../periods";
import { exerciseMonths, fiscalChecksPourDossier, runFiscalChecks } from "../fiscalCoherence";
import { generateIsDeclaration, generateTvaDeclaration } from "../actions";
import type { JournalEntry } from "../types";

const sleep = (ms = 120) => new Promise((r) => setTimeout(r, ms));
const cid = () => getDB().companies[0].id;
const BORNES = { startDate: "2025-07-01", endDate: "2026-06-30" };

const vente = (id: string, date: string, montant: number): JournalEntry => ({
  id, companyId: cid(), fiscalYearId: "fy-dec", periodId: "p-dec",
  journalId: "j1", number: id.toUpperCase(), date, label: `Vente ${date}`,
  reference: `FAC-${id}`, status: "validated",
  createdAt: `${date}T00:00:00Z`, updatedAt: `${date}T00:00:00Z`,
  // Vente TTC à 18 % : la TVA collectée porte sur le compte 443, comme au grand livre.
  lines: [
    { id: `${id}-d`, accountId: "521", label: "Banque", debit: Math.round(montant * 1.18), credit: 0, taxCode: null, thirdPartyId: null, analytic: null },
    { id: `${id}-c`, accountId: "706", label: "Prestations", debit: 0, credit: montant, taxCode: null, thirdPartyId: null, analytic: null },
    { id: `${id}-t`, accountId: "443", label: "TVA collectée", debit: 0, credit: Math.round(montant * 0.18), taxCode: null, thirdPartyId: null, analytic: null },
  ],
} as never);

/** Dossier de démonstration ramené à un exercice 2025-07-01 → 2026-06-30. */
async function dossierDecale() {
  mutate((s) => {
    s.fiscalYears = s.fiscalYears.map((f) => (f.companyId === cid()
      ? { ...f, label: "Exercice 2025-2026", startDate: BORNES.startDate, endDate: BORNES.endDate }
      : f));
    s.entries = s.entries.filter((e) => e.companyId !== cid());
    s.taxDeclarations = s.taxDeclarations.filter((d) => d.companyId !== cid());
    s.entries.push(
      vente("v-avant", "2025-03-01", 9_000_000),  // avant l'ouverture
      vente("v-aout", "2025-08-10", 2_000_000),  // dans l'exercice
      vente("v-mars", "2026-03-15", 3_000_000),  // dans l'exercice
      vente("v-apres", "2026-09-01", 7_000_000),  // après la clôture
    );
  });
  await sleep();
}

function dossierControle(bornes?: { startDate: string; endDate: string }) {
  const db = getDB();
  const c = db.companies[0];
  const fy = exerciceDe(db.fiscalYears, c.id, "2025");
  const entries = bornes ? entriesDeExercice(db.entries.filter((e) => e.companyId === c.id), fy!) : db.entries.filter((e) => e.companyId === c.id);
  return fiscalChecksPourDossier({
    company: { id: c.id, name: c.name, tvaPeriodicity: c.tvaPeriodicity },
    entries,
    accounts: db.accounts,
    declarations: db.taxDeclarations.filter((d) => d.companyId === c.id),
    taxAdjustments: [],
    tvaRate: 18,
    exercise: "2025",
    bornes,
  });
}

describe("bornes d'exercice — un exercice décalé reste un exercice (P58)", () => {
  beforeEach(async () => {
    resetDB();
    seedDatabase();
    await dossierDecale();
  });

  it("nomme l'exercice par ses bornes quand il est décalé", () => {
    const db = getDB();
    const fy = exerciceDe(db.fiscalYears, cid(), "2025")!;
    expect(fy).toBeTruthy();
    expect(anneeExercice(fy)).toBe("2025");
    expect(libelleExercice(fy)).toBe("Exercice 2025-2026");
    // Un exercice calendaire garde son libellé d'année.
    expect(libelleExercice({ ...fy, startDate: "2026-01-01", endDate: "2026-12-31" })).toBe("Exercice 2026");
  });

  it("ne retient que les écritures dans les bornes", () => {
    const db = getDB();
    const fy = exerciceDe(db.fiscalYears, cid(), "2025")!;
    const dedans = entriesDeExercice(db.entries.filter((e) => e.companyId === cid()), fy);
    expect(dedans.map((e) => e.date).sort()).toEqual(["2025-08-10", "2026-03-15"]);
    // Bornes incluses.
    expect(entriesDeExercice([{ date: "2025-07-01" }, { date: "2026-06-30" }, { date: "2026-07-01" }], BORNES)).toHaveLength(2);
  });

  it("énumère les douze mois des bornes, à cheval sur deux années civiles", () => {
    const mois = exerciseMonths(2025, BORNES);
    expect(mois).toHaveLength(12);
    expect(mois[0].key).toBe("2025-07");
    expect(mois[11].key).toBe("2026-06");
    // Calendaire : les douze mois de l'année.
    expect(exerciseMonths(2026)[0].key).toBe("2026-01");
    expect(exerciseMonths(2026)).toHaveLength(12);
  });

  it("déclare l'IS sur les seules écritures de l'exercice", async () => {
    expect(generateIsDeclaration(cid(), "2025").ok).toBe(true);
    await sleep(150);
    const decl = getDB().taxDeclarations.filter((d) => d.taxCode === "IS").at(-1)!;
    expect(decl.periodLabel).toBe("Exercice 2025");
    // 2 000 000 + 3 000 000 = 5 000 000 : ni les 9 000 000 d'avant ouverture,
    // ni les 7 000 000 d'après clôture.
    expect(decl.breakdown.find((b) => b.label === "Produits (classes 7 et 8)")!.amount).toBe(5_000_000);
    expect(decl.resultatFiscal).toBe(5_000_000);
    // 27 % de 5 000 000 = 1 350 000 ; minimum 1 % = 50 000.
    expect(decl.breakdown.find((b) => b.label === "Impôt dû (le plus élevé des deux)")!.amount).toBe(1_350_000);
    const log = getDB().auditLogs.filter((l) => l.action === "GEN_IS").at(-1)!;
    expect(log.after).toContain("(2025-07-01 → 2026-06-30)");
  });

  it("contrôle la TVA sur les douze mois des bornes", async () => {
    const cidDemo = cid();
    generateTvaDeclaration(cidDemo, { year: 2025, month: 7 }); // août 2025 : 360 000
    await sleep(80);
    generateTvaDeclaration(cidDemo, { year: 2026, month: 2 }); // mars 2026 : 540 000
    await sleep(120);

    const avecBornes = dossierControle(BORNES);
    const somme = avecBornes.checks.find((c) => c.id === "tva-somme")!;
    expect(somme.actual).toBe(900_000);
    expect(somme.expected).toBe(900_000);
    expect(somme.status).toBe("ok");
    expect(avecBornes.checks.find((c) => c.id === "tva-manquant")!.status).toBe("ok");
  });

  it("sans les bornes, la même déclaration est jugée sur une demi-année", async () => {
    generateTvaDeclaration(cid(), { year: 2025, month: 7 });
    await sleep(80);
    generateTvaDeclaration(cid(), { year: 2026, month: 2 });
    await sleep(120);

    const calcule = runFiscalChecks({
      declarations: getDB().taxDeclarations.filter((d) => d.companyId === cid()),
      entries: getDB().entries.filter((e) => e.companyId === cid() && e.date.startsWith("2025")),
      year: 2025,
      tvaRate: 18,
    });
    const somme = calcule.find((c) => c.id === "tva-somme")!;
    // Filtre « année 2025 » : la déclaration de mars 2026 n'est pas vue (360 000
    // au lieu de 900 000) et le recalcul avale la vente de mars 2025, hors
    // exercice (1 980 000 au lieu de 900 000) → un écart de −1 620 000 inventé.
    expect(somme.actual).toBe(360_000);
    expect(somme.expected).toBe(1_980_000);
    expect(somme.status).toBe("critical");
    expect(somme.diff).toBe(-1_620_000);
  });

  it("nomme le mois manquant avec son année quand l'exercice enjambe deux ans", async () => {
    generateTvaDeclaration(cid(), { year: 2025, month: 7 });
    await sleep(120);
    const summary = dossierControle(BORNES);
    const manquant = summary.checks.find((c) => c.id === "tva-manquant")!;
    expect(manquant.status).toBe("warning");
    expect(manquant.detail).toContain("mars 2026");
    expect(manquant.detail).not.toContain("août");
  });

  it("détecte un doublon à cheval sur deux années civiles", async () => {
    mutate((s) => {
      const base = {
        companyId: cid(), taxCode: "TVA" as const, base: 0, amount: 0, breakdown: [],
        status: "ready" as const, dueDate: "2026-05-15", createdAt: "2026-01-01T00:00:00Z",
      };
      s.taxDeclarations.push(
        { ...base, id: "d-t2", periodLabel: "T2 2026" },
// @ts-expect-error doublon volontaire : deux libellés couvrent le même mois
        { ...base, id: "d-mai", periodLabel: "mai 2026" },
      );
    });
    await sleep();
    const summary = dossierControle(BORNES);
    const doublon = summary.checks.find((c) => c.id === "tva-doublon")!;
    expect(doublon.status).toBe("critical");
    expect(doublon.detail).toContain("mai 2026");
  });
});
