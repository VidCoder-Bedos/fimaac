/**
 * P47 — la déclaration TVA porte sur SA période.
 *
 * Avant : `generateTvaDeclaration` passait **toutes** les écritures du dossier à
 * `computeTax`, quel que soit le mois demandé. Une déclaration « novembre 2026 »
 * additionnait donc les douze mois (2 473 332), et décembre re-déclarait la même
 * TVA. Deux dépôts pour un seul impôt — et l'écran affichait un chiffre annuel
 * sous un libellé mensuel.
 */
import { describe, expect, it, beforeEach } from "vitest";
import { seedDatabase } from "../seed";
import { getDB, resetDB } from "../store";
import { generateTvaDeclaration } from "../actions";
import { entriesForMonth } from "../periods";
import { computeTax } from "../tax";

const sleep = (ms = 150) => new Promise((r) => setTimeout(r, ms));
const companyId = () => getDB().companies[0].id;

describe("entriesForMonth — le filtre de période", () => {
  const entries = [
    { date: "2026-01-31", id: "a" },
    { date: "2026-01-01", id: "b" },
    { date: "2026-02-01", id: "c" },
    { date: "2025-12-31", id: "d" },
    { date: "2026-12-05", id: "e" },
    { date: "", id: "f" },
  ];

  it("retient les bornes du mois, du premier au dernier jour", () => {
    expect(entriesForMonth(entries, 2026, 0).map((e) => e.id)).toEqual(["a", "b"]);
    expect(entriesForMonth(entries, 2026, 1).map((e) => e.id)).toEqual(["c"]);
  });

  it("ne confond pas janvier et décembre d'une autre année", () => {
    expect(entriesForMonth(entries, 2025, 11).map((e) => e.id)).toEqual(["d"]);
    expect(entriesForMonth(entries, 2026, 11).map((e) => e.id)).toEqual(["e"]);
    expect(entriesForMonth(entries, 2026, 0)).not.toContainEqual({ date: "2025-12-31", id: "d" });
  });

  it("ignore une date vide au lieu de la ranger quelque part", () => {
    expect(entriesForMonth(entries, 2026, 0).some((e) => e.id === "f")).toBe(false);
  });
});

describe("la déclaration TVA d'un mois ne contient que ce mois", () => {
  beforeEach(() => {
    resetDB();
    seedDatabase();
  });

  it("les douze déclarations de l'exercice totalisent exactement la TVA annuelle", async () => {
    const cid = companyId();
    const year = new Date().getFullYear();
    let total = 0;
    const labels: string[] = [];
    for (let month = 0; month < 12; month++) {
      const r = generateTvaDeclaration(cid, { year, month });
      expect(r.ok).toBe(true);
      await sleep(60);
      const decl = getDB().taxDeclarations.filter((d) => d.taxCode === "TVA").at(-1)!;
      labels.push(decl.periodLabel);
      total += decl.amount;
    }
    // Le chiffre annuel du dossier (P0-2) se décompose sans perte ni doublon.
    expect(total).toBe(2_473_332);
    expect(new Set(labels).size).toBe(12);
    expect(labels[0]).toBe(`janvier ${year}`);
    expect(labels[11]).toBe(`décembre ${year}`);
  });

  it("un mois ne déclare jamais le total de l'exercice", async () => {
    const cid = companyId();
    const year = new Date().getFullYear();
    generateTvaDeclaration(cid, { year, month: 0 });
    await sleep(60);
    const janvier = getDB().taxDeclarations.filter((d) => d.taxCode === "TVA").at(-1)!;
    expect(janvier.periodLabel).toBe(`janvier ${year}`);
    expect(janvier.amount).toBe(274_686);
    expect(janvier.amount).not.toBe(2_473_332);
    // Le CA de janvier vaut celui des ventes de janvier, pas celui de l'année.
    expect(janvier.base).toBe(2_290_000);
  });

  it("un mois créditeur ne fait pas payer les mois suivants", async () => {
    const cid = companyId();
    const year = new Date().getFullYear();
    generateTvaDeclaration(cid, { year, month: 2 }); // mars : créditeur
    await sleep(60);
    const mars = getDB().taxDeclarations.filter((d) => d.taxCode === "TVA").at(-1)!;
    expect(mars.amount).toBe(0);
    expect(mars.creditReporte).toBe(339_847);

    generateTvaDeclaration(cid, { year, month: 3 }); // avril : impute le crédit
    await sleep(60);
    const avril = getDB().taxDeclarations.filter((d) => d.taxCode === "TVA").at(-1)!;
    expect(avril.creditAnterieur).toBe(339_847);
    expect(avril.amount).toBe(0);
    expect(avril.creditReporte).toBe(107_635);
  });

  it("déclare « néant » un mois sans écriture, en le disant", async () => {
    const cid = companyId();
    // 2031 n'a aucune écriture : la déclaration est nulle, jamais silencieuse.
    const r = generateTvaDeclaration(cid, { year: 2031, month: 4 });
    expect(r.ok).toBe(true);
    await sleep(60);
    const decl = getDB().taxDeclarations.filter((d) => d.taxCode === "TVA").at(-1)!;
    expect(decl.periodLabel).toBe("mai 2031");
    expect(decl.amount).toBe(0);
    expect(decl.base).toBe(0);
    expect(decl.breakdown.some((b) => b.label.startsWith("Aucune écriture comptabilisée"))).toBe(true);
  });

  it("l'écran et la déclaration lisent le même mois", async () => {
    const cid = companyId();
    const year = new Date().getFullYear();
    const entries = getDB().entries.filter((e) => e.companyId === cid);
    const fromScreen = computeTax("TVA", entriesForMonth(entries, year, 0), getDB().taxRules)!;
    generateTvaDeclaration(cid, { year, month: 0 });
    await sleep(60);
    const decl = getDB().taxDeclarations.filter((d) => d.taxCode === "TVA").at(-1)!;
    expect(decl.amount).toBe(fromScreen.montant);
    expect(decl.base).toBe(fromScreen.base);
  });

  it("trace dans l'audit le nombre d'écritures de la période", async () => {
    const cid = companyId();
    generateTvaDeclaration(cid, { year: new Date().getFullYear(), month: 0 });
    await sleep(150);
    const log = getDB().auditLogs.filter((l) => l.action === "GEN_TVA").at(-1)!;
    expect(JSON.stringify(log.after)).toMatch(/écriture\(s\) de la période/);
  });
});
