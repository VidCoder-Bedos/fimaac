/**
 * P128 — Le grand livre se lit dans l'ordre du journal, et il porte son solde.
 *
 * Défaut mesuré avant ce lot : les lignes du compte étaient recopiées dans
 * l'ordre où l'écran lui donnait les écritures (date décroissante) — un grand
 * livre à l'envers, sans date, sans numéro d'écriture, et sans le solde courant
 * qui en fait un grand livre.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { csvGrandLivre, mouvementsDuCompte, sensSolde, soldeGrandLivre } from "../grandLivreOrdre";
import type { JournalEntry, JournalEntryLine } from "../types";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

const ligne = (id: string, accountId: string, debit: number, credit: number): JournalEntryLine => ({
  id,
  accountId,
  label: `Ligne ${id}`,
  debit,
  credit,
  taxCode: null,
  thirdPartyId: null,
  analytic: null,
});

const ecriture = (
  id: string,
  number: string,
  date: string,
  lines: JournalEntryLine[],
  status: JournalEntry["status"] = "validated",
): JournalEntry => ({
  id,
  companyId: "c1",
  fiscalYearId: "fy1",
  periodId: "p1",
  journalId: "j1",
  number,
  date,
  reference: "",
  label: `Écriture ${number}`,
  sourceDocumentId: null,
  authorId: "u1",
  validatorId: null,
  status,
  lines,
  attachmentDocIds: [],
  createdAt: date,
  updatedAt: date,
});

// L'écran donne les écritures du plus récent au plus ancien.
const ecritures: JournalEntry[] = [
  ecriture("e3", "3", "2026-03-31", [ligne("l3", "401", 0, 400_000)]),
  ecriture("e2", "2", "2026-02-28", [ligne("l2", "401", 0, 500_000)]),
  ecriture("e1", "1", "2026-01-15", [ligne("l1", "401", 1_000_000, 0)]),
  ecriture("e9", "99", "2026-01-20", [ligne("l9", "401", 0, 100_000)], "draft"),
  ecriture("e8", "8", "2026-03-01", [ligne("l8", "512", 50_000, 0)]),
];

describe("P128 > le grand livre se lit dans l'ordre du journal", () => {
  it("la plus ancienne écriture vient d'abord, malgré l'ordre de l'écran", () => {
    expect(mouvementsDuCompte(ecritures, "401").map((m) => m.id)).toEqual(["l1", "l2", "l3"]);
  });

  it("les brouillons ne sont pas des mouvements", () => {
    expect(mouvementsDuCompte(ecritures, "401").map((m) => m.id)).not.toContain("l9");
  });

  it("un autre compte ne mélange pas ses mouvements", () => {
    expect(mouvementsDuCompte(ecritures, "512").map((m) => m.id)).toEqual(["l8"]);
  });

  it("sans compte choisi, aucun mouvement", () => {
    expect(mouvementsDuCompte(ecritures, "")).toEqual([]);
  });

  it("deux écritures le même jour se rangent par numéro, pas par hasard", () => {
    const jour = [
      ecriture("b", "12", "2026-05-01", [ligne("lb", "601", 200, 0)]),
      ecriture("a", "9", "2026-05-01", [ligne("la", "601", 100, 0)]),
    ];
    expect(mouvementsDuCompte(jour, "601").map((m) => m.id)).toEqual(["la", "lb"]);
  });

  it("chaque mouvement porte sa date et son numéro d'écriture", () => {
    const [premier] = mouvementsDuCompte(ecritures, "401");
    expect(premier.date).toBe("2026-01-15");
    expect(premier.numero).toBe("1");
    expect(premier.label).toBe("Ligne l1");
  });
});

describe("P128 > chaque ligne porte le solde du compte après elle", () => {
  const mouvements = mouvementsDuCompte(ecritures, "401");

  it("le solde courant se cumule débit moins crédit", () => {
    expect(mouvements.map((m) => m.solde)).toEqual([1_000_000, 500_000, 100_000]);
  });

  it("un solde créditeur devient négatif dans le courant", () => {
    const credit = mouvementsDuCompte(
      [ecriture("x", "1", "2026-01-01", [ligne("x1", "401", 0, 750_000)])],
      "401",
    );
    expect(credit[0].solde).toBe(-750_000);
  });

  it("le solde final est celui de la dernière ligne, et 0 sans mouvement", () => {
    expect(soldeGrandLivre(mouvements)).toBe(100_000);
    expect(soldeGrandLivre([])).toBe(0);
  });

  it("le sens du solde se dit en clair", () => {
    expect(sensSolde(100)).toBe("debiteur");
    expect(sensSolde(-100)).toBe("crediteur");
    expect(sensSolde(0)).toBe("nul");
  });
});

describe("P128 > l'écran câble l'ordre et le solde (garde de source)", () => {
  const page = lire("src/pages/Accounting.tsx");

  it("le grand livre ne recopie plus l'ordre de l'écran", () => {
    // P145 : la source du calcul est `tous`, la fenêtre de dates s'applique ensuite.
    expect(page).toContain("const tous = acc ? mouvementsDuCompte(entries, acc) : [];");
    expect(page).not.toContain("ledgerForAccount");
  });

  it("la colonne solde existe, et le total porte le solde final", () => {
    // P148 — l'en-tête de colonne déclare sa portée.
    expect(page).toContain("<th scope=\"col\" className=\"px-3 py-2\">Date</th>");
    expect(page).toContain("<th scope=\"col\" className=\"px-3 py-2 text-right\">Solde</th>");
    expect(page).toContain("const soldeFin = soldeGrandLivre(lines);");
    expect(page).toContain("sensSolde(soldeFin)");
  });

  it("le sous-titre dit l'ordre et le solde courant", () => {
    expect(page).toContain("ordre du journal, solde courant");
  });
});

describe("P129 > le grand livre s'exporte tel qu'il se lit", () => {
  const mouvements = mouvementsDuCompte(ecritures, "401");

  it("l'en-tête nomme les huit colonnes, dans l'ordre de l'écran (P151 : le lettrage)", () => {
    expect(csvGrandLivre([])).toBe('"Date";"N°";"Libellé";"Débit";"Crédit";"Lettrage";"Solde";"Sens"');
  });

  it("une ligne par mouvement, dans l'ordre du journal", () => {
    // En-tête, solde d'ouverture, trois mouvements, totaux (P161).
    const lignes = csvGrandLivre(mouvements).split("\n");
    expect(lignes).toHaveLength(6);
    expect(lignes[2]).toBe('"2026-01-15";"1";"Ligne l1";"1000000";"0";"";"1000000";"D"');
    expect(lignes[4]).toBe('"2026-03-31";"3";"Ligne l3";"0";"400000";"";"100000";"D"');
  });

  it("le solde part signé, le sens part en clair", () => {
    const credit = mouvementsDuCompte([ecriture("x", "1", "2026-01-01", [ligne("x1", "401", 0, 750_000)])], "401");
    const derniere = csvGrandLivre(credit).split("\n")[2];
    expect(derniere).toContain('"-750000";"C"');
  });

  it("un solde nul ne s'invente pas un sens", () => {
    const nul = mouvementsDuCompte(
      [ecriture("n", "1", "2026-01-01", [ligne("n1", "401", 100, 100)])],
      "401",
    );
    expect(csvGrandLivre(nul).split("\n")[2]).toContain('"0";"—"');
  });

  it("un libellé à guillemets ne casse pas le fichier", () => {
    const piege = mouvementsDuCompte(
      [ecriture("p", "1", "2026-01-01", [{ ...ligne("p1", "401", 10, 0), label: 'Fournisseur "divers"' }])],
      "401",
    );
    expect(csvGrandLivre(piege).split("\n")[2]).toContain('"Fournisseur ""divers"""');
  });

  it("aucun mouvement : l'en-tête seul, pas un fichier tronqué", () => {
    expect(csvGrandLivre([]).split("\n")).toHaveLength(1);
  });
});

describe("P129 > l'écran branche l'export (garde de source)", () => {
  const page = lire("src/pages/Accounting.tsx");

  it("le bouton exporte le grand livre affiché et se désactive à vide", () => {
    expect(page).toContain("csvGrandLivre(lines)");
    expect(page).toContain('disabled={lines.length === 0}');
    expect(page).toContain("grand_livre_${acc || \"aucun\"}_${lines.length}_mouvement");
  });
});
