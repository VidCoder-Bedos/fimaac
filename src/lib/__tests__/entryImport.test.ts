/**
 * P41 — L'import d'écritures en lot.
 *
 * Le registre reprochait à la « saisie en lot » de ne pas passer par le
 * contrôle d'exercice. Elle n'existait pas. Ce lot la crée avec la règle
 * inverse de celle qu'on trouvait ailleurs dans l'audit : **rien n'est deviné**.
 * Une date illisible, une pièce déséquilibrée, un compte inconnu ou une date
 * hors exercice sont refusés avec leur motif — et les pièces acceptées arrivent
 * en brouillon, jamais validées d'office.
 */
import { describe, it, expect, beforeEach } from "vitest";
import {
  parseEntriesDelimited,
  parseEntriesGrid,
  parseImportAmount,
  parseImportDate,
  detectDelimiter,
  splitRow,
} from "../entryImport";
import { sheetToGrid, gridIsEmpty, type SheetLike } from "../xlsxGrid";
import { importEntries } from "../actions";
import { getDB, resetDB } from "../store";
import { seedDatabase } from "../seed";

const sleep = (ms = 180) => new Promise((r) => setTimeout(r, ms));

const HEADER = "Date;Pièce;Journal;Compte;Libellé;Débit;Crédit";
const CSV = [
  HEADER,
  "05/01/2026;IMP-001;VTE;4111;Facture client;1180000;",
  "05/01/2026;IMP-001;VTE;7061;Prestation;;1000000",
  "05/01/2026;IMP-001;VTE;4431;TVA 18 %;;180000",
].join("\n");

describe("P41 > primitives de lecture", () => {
  it("devine le séparateur et respecte les guillemets", () => {
    expect(detectDelimiter(CSV)).toBe(";");
    expect(detectDelimiter("a,b\n1,2")).toBe(",");
    expect(detectDelimiter("une seule colonne")).toBe(";");
    expect(splitRow('a;"b;c";d', ";")).toEqual(["a", "b;c", "d"]);
    expect(splitRow('a;"dit ""bonjour""";b', ";")).toEqual(["a", 'dit "bonjour"', "b"]);
  });

  it("lit les montants à la française, à l'anglaise et les négatifs", () => {
    expect(parseImportAmount("1 234,56")).toBe(1234.56);
    expect(parseImportAmount("1,234.56")).toBe(1234.56);
    expect(parseImportAmount("1.234,56")).toBe(1234.56);
    expect(parseImportAmount("250000 FCFA")).toBe(250000);
    expect(parseImportAmount("(250)")).toBe(-250);
    expect(parseImportAmount("-250,5")).toBe(-250.5);
    expect(parseImportAmount("")).toBe(0);
    expect(parseImportAmount("abc")).toBeNull();
  });

  it("lit les dates dans trois formats et refuse les dates impossibles", () => {
    expect(parseImportDate("2026-01-05")).toBe("2026-01-05");
    expect(parseImportDate("05/01/2026")).toBe("2026-01-05");
    expect(parseImportDate("5-1-2026")).toBe("2026-01-05");
    expect(parseImportDate("31/02/2026")).toBeNull(); // 31 février n'existe pas
    expect(parseImportDate("2026-13-01")).toBeNull();
    expect(parseImportDate("hier")).toBeNull();
  });
});

describe("P41 > lecture d'un fichier", () => {
  it("regroupe les lignes par pièce et équilibre chaque écriture", () => {
    const r = parseEntriesDelimited(CSV);
    expect(r.ok).toBe(true);
    expect(r.entries).toHaveLength(1);
    const e = r.entries[0];
    expect(e.piece).toBe("IMP-001");
    expect(e.date).toBe("2026-01-05");
    expect(e.journal).toBe("VTE");
    expect(e.lines).toHaveLength(3);
    expect(r.totals).toEqual({ debit: 1180000, credit: 1180000 });
    expect(r.readRows).toBe(3);
  });

  it("refuse une pièce déséquilibrée en donnant l'écart", () => {
    const csv = [HEADER, "05/01/2026;D1;OD;601;Achat;1000;", "05/01/2026;D1;OD;4011;Fournisseur;;900"].join("\n");
    const r = parseEntriesDelimited(csv);
    expect(r.ok).toBe(false);
    const error = r.issues.find((i) => i.level === "error")!;
    expect(error.message).toContain("déséquilibrée de 100.00");
  });

  it("refuse une pièce d'une seule ligne et une ligne à zéro", () => {
    const seule = parseEntriesDelimited([HEADER, "05/01/2026;S1;OD;601;Achat;500;"].join("\n"));
    expect(seule.issues.some((i) => i.message.includes("une seule ligne"))).toBe(true);
    const zero = parseEntriesDelimited([HEADER, "05/01/2026;Z1;OD;601;Achat;0;", "05/01/2026;Z1;OD;4011;Fournisseur;0;"].join("\n"));
    expect(zero.issues.some((i) => i.message.includes("à zéro"))).toBe(true);
  });

  it("refuse un compte inconnu du plan et un journal inconnu avec avertissement", () => {
    const accounts = [{ code: "4111" }, { code: "7061" }, { code: "4431" }];
    const csv = [
      HEADER,
      "05/01/2026;P1;ZZ;4111;Client;1000;",
      "05/01/2026;P1;ZZ;7061;Vente;;1000",
      "05/01/2026;P2;ZZ;9999;Compte bidon;500;",
      "05/01/2026;P2;ZZ;7061;Vente;;500",
    ].join("\n");
    const r = parseEntriesDelimited(csv, { accounts, journals: [{ code: "VTE" }, { code: "ODV" }] });
    expect(r.issues.some((i) => i.message.includes("9999") && i.level === "error")).toBe(true);
    expect(r.issues.some((i) => i.level === "warning" && i.message.includes("opérations diverses"))).toBe(true);
    // Le code est conservé : c'est l'import qui le résout, et il le dit.
    expect(r.entries.map((e) => e.journal)).toEqual(["ZZ"]);
  });

  it("refuse un en-tête illisible plutôt que de rendre zéro ligne en silence", () => {
    const r = parseEntriesDelimited("n'importe quoi\n1;2;3");
    expect(r.ok).toBe(false);
    expect(r.issues[0].message).toContain("En-tête illisible");
  });

  it("un fichier vide est refusé, motif à l'appui", () => {
    const r = parseEntriesDelimited("   \n  ");
    expect(r.ok).toBe(false);
    expect(r.issues[0].message).toContain("Fichier vide");
  });
});

describe("P41 > l'import passe par le contrôle d'exercice et arrive en brouillon", () => {
  beforeEach(() => {
    resetDB();
    seedDatabase();
  });

  it("place les pièces dans l'exercice et les laisse en brouillon", async () => {
    const companyId = getDB().companies[0].id;
    const before = getDB().entries.filter((e) => e.companyId === companyId).length;
    const r = importEntries(companyId, CSV);
    expect(r.ok).toBe(true);
    expect(r.imported).toBe(1);
    await sleep();

    const entries = getDB().entries.filter((e) => e.companyId === companyId);
    expect(entries).toHaveLength(before + 1);
    const imported = entries.at(-1)!;
    expect(imported.status).toBe("draft");
    expect(imported.reference).toBe("IMP-001");
    expect(imported.fiscalYearId).toBeTruthy();
    expect(imported.periodId).toBeTruthy();
    expect(imported.lines.reduce((s, l) => s + l.debit, 0)).toBe(1180000);
    const trace = getDB().auditLogs.find((a) => a.action === "IMPORT_ENTRIES")!;
    expect(trace.after).toContain("1 pièce(s) importée(s) en brouillon");
  });

  it("refuse une date hors exercice au lieu de la ranger ailleurs", async () => {
    const companyId = getDB().companies[0].id;
    const horsExercice = [
      HEADER,
      "05/01/2019;OLD-1;ODV;601;Achat;1000;",
      "05/01/2019;OLD-1;ODV;4011;Fournisseur;;1000",
      "05/01/2026;OK-1;ODV;601;Achat;2000;",
      "05/01/2026;OK-1;ODV;4011;Fournisseur;;2000",
    ].join("\n");
    const before = getDB().entries.length;
    const r = importEntries(companyId, horsExercice);
    expect(r.ok).toBe(true);
    expect(r.imported).toBe(1);
    expect(r.refused).toBe(1);
    expect(r.issues.some((i) => i.message.includes("OLD-1") && i.level === "error")).toBe(true);
    await sleep();
    expect(getDB().entries).toHaveLength(before + 1);
  });

  it("numérote à la suite du journal et n'invalide rien d'existant", async () => {
    const companyId = getDB().companies[0].id;
    const before = getDB().entries.filter((e) => e.companyId === companyId).map((e) => e.number);
    importEntries(companyId, CSV);
    await sleep();
    const imported = getDB().entries.at(-1)!;
    expect(before).not.toContain(imported.number);
    expect(imported.number).toMatch(/^VTE-\d+$/);
  });

  it("un fichier sans aucune pièce plaçable est un refus explicite", () => {
    const companyId = getDB().companies[0].id;
    const r = importEntries(companyId, [HEADER, "01/01/2019;X;ODV;601;A;10;", "01/01/2019;X;ODV;4011;B;;10"].join("\n"));
    expect(r.ok).toBe(false);
    expect(r.error).toContain("exercice ouvert");
  });
});

describe("P42 > lecture d'un classeur (mêmes règles que le CSV)", () => {
  /** Faux onglet ExcelJS : valeurs brutes, dates en `Date`, montants en nombre. */
  const sheet = (rows: unknown[][]): SheetLike => ({
    rowCount: rows.length,
    columnCount: Math.max(...rows.map((r) => r.length)),
    getRow: (r) => ({ getCell: (c) => ({ value: rows[r - 1]?.[c - 1] ?? null }) }),
  });

  const grid = (): unknown[][] => [
    ["Date", "Pièce", "Journal", "Compte", "Libellé", "Débit", "Crédit"],
    [new Date(Date.UTC(2026, 0, 5)), "XL-001", "VTE", "4111", "Facture client", 1180000, null],
    [new Date(Date.UTC(2026, 0, 5)), "XL-001", "VTE", "7061", "Prestation", null, 1000000],
    [new Date(Date.UTC(2026, 0, 5)), "XL-001", "VTE", "4431", "TVA 18 %", null, 180000],
  ];

  it("extrait une feuille en grille et reconnaît une feuille vide", () => {
    const g = sheetToGrid(sheet(grid()));
    expect(g).toHaveLength(4);
    expect(g[1][0]).toBeInstanceOf(Date);
    expect(g[1][5]).toBe(1180000);
    expect(gridIsEmpty(sheetToGrid(sheet([["", null]])))).toBe(true);
    expect(gridIsEmpty(sheetToGrid(sheet(grid())))).toBe(false);
  });

  it("lit les dates Excel et les montants numériques sans les déformer", () => {
    expect(parseImportDate(new Date(Date.UTC(2026, 0, 5)))).toBe("2026-01-05");
    expect(parseImportDate(new Date("invalid"))).toBeNull();
    expect(parseImportAmount(1180000)).toBe(1180000);
    expect(parseImportAmount(1234.56)).toBe(1234.56);
  });

  it("regroupe et équilibre comme pour un CSV", () => {
    const r = parseEntriesGrid(grid(), { accounts: [{ code: "4111" }, { code: "7061" }, { code: "4431" }] });
    expect(r.ok).toBe(true);
    expect(r.entries).toHaveLength(1);
    expect(r.entries[0]).toMatchObject({ piece: "XL-001", date: "2026-01-05", journal: "VTE" });
    expect(r.totals).toEqual({ debit: 1180000, credit: 1180000 });
  });

  it("refuse les mêmes défauts, avec les mêmes motifs", () => {
    const r = parseEntriesGrid([
      ["Date", "Pièce", "Journal", "Compte", "Libellé", "Débit", "Crédit"],
      [new Date(Date.UTC(2026, 0, 5)), "XL-2", "VTE", "601", "Achat", 1000, null],
      [new Date(Date.UTC(2026, 0, 5)), "XL-2", "VTE", "4011", "Fournisseur", null, 900],
    ]);
    expect(r.ok).toBe(false);
    expect(r.issues.some((i) => i.message.includes("déséquilibrée de 100.00"))).toBe(true);
  });

  it("une grille vide est un fichier vide, pas un import silencieux", () => {
    const r = parseEntriesGrid([]);
    expect(r.ok).toBe(false);
    expect(r.issues[0].message).toContain("Fichier vide");
  });

  it("un classeur se lit par la même action que le texte", async () => {
    resetDB();
    seedDatabase();
    const companyId = getDB().companies[0].id;
    const r = importEntries(companyId, grid());
    expect(r.ok).toBe(true);
    expect(r.imported).toBe(1);
    await sleep();
    const imported = getDB().entries.at(-1)!;
    expect(imported.reference).toBe("XL-001");
    expect(imported.status).toBe("draft");
  });
});
