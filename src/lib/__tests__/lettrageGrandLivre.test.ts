/**
 * P151 — La lettre se voit dans le grand livre, et l'export la porte.
 *
 * Suite directe de la P150 : le lettrage partiel existe (`letteredAmount`), mais
 * le grand livre ne montrait rien. Une ligne soldée et une ligne réglée à 60 %
 * s'y lisaient exactement pareil — deux lignes avec du débit et du crédit, sans
 * un mot sur ce qui était réglé.
 *
 * Règle : **un mouvement dit s'il est lettré, et de combien.**
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { csvGrandLivre, mouvementsDuCompte } from "../grandLivreOrdre";
import { seedDatabase } from "../seed";
import type { JournalEntry, JournalEntryLine } from "../types";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

const ligne = (id: string, accountId: string, debit: number, credit: number, extra: Partial<JournalEntryLine> = {}) =>
  ({ id, accountId, debit, credit, label: `Ligne ${id}`, taxCode: null, thirdPartyId: null, analytic: null, ...extra }) as JournalEntryLine;
const ecriture = (id: string, number: string, date: string, lignes: JournalEntryLine[]): JournalEntry =>
  ({ id, number, journalId: "j1", companyId: "c1", date, label: "Pièce", reference: number, status: "validated", updatedAt: "2026-11-30T10:00:00.000Z", lines: lignes }) as unknown as JournalEntry;

const ECRITURES = [
  ecriture("e1", "VE-1", "2026-01-10", [ligne("l1", "4111", 100_000, 0, { letter: "A" })]),
  ecriture("e2", "VE-2", "2026-02-10", [ligne("l2", "4111", 100_000, 0, { letter: "B", letteredAmount: 60_000 })]),
  ecriture("e3", "VE-3", "2026-03-10", [ligne("l3", "4111", 0, 40_000)]),
  // Un lettrage déclaré égal à la ligne n'est PAS partiel : la garde doit le dire.
  ecriture("e4", "VE-4", "2026-04-10", [ligne("l4", "4111", 50_000, 0, { letter: "C", letteredAmount: 50_000 })]),
];
const MOUVEMENTS = mouvementsDuCompte(ECRITURES, "4111");

describe("P151 — ce que le mouvement porte", () => {
  it("une ligne lettrée en entier porte sa lettre, sans part", () => {
    expect(MOUVEMENTS[0]).toMatchObject({ lettre: "A", lettrePartielle: null });
  });

  it("une ligne lettrée en partie porte sa lettre ET la part réglée", () => {
    expect(MOUVEMENTS[1]).toMatchObject({ lettre: "B", lettrePartielle: 60_000 });
  });

  it("une ligne non lettrée ne porte rien", () => {
    expect(MOUVEMENTS[2]).toMatchObject({ lettre: null, lettrePartielle: null });
  });

  it("un montant déclaré égal à la ligne n'est pas un lettrage partiel", () => {
    expect(MOUVEMENTS[3]).toMatchObject({ lettre: "C", lettrePartielle: null });
  });

  it("la lettre ne change ni l'ordre, ni le solde courant (P128 intacte)", () => {
    expect(MOUVEMENTS.map((m) => m.id)).toEqual(["l1", "l2", "l3", "l4"]);
    expect(MOUVEMENTS.map((m) => m.solde)).toEqual([100_000, 200_000, 160_000, 210_000]);
  });
});

describe("P151 — ce que l'export écrit", () => {
  it("la lettre s'écrit vide, seule, ou avec sa part", () => {
    // `lettreEnClair` est interne : c'est l'export qui la dit, et c'est lui qu'on lit.
    // Depuis P161 l'export ouvre sur « Solde d'ouverture » : les mouvements
    // commencent à la deuxième ligne de données.
    const colonne = (csv: string, i: number) => csv.split("\n")[i].split(";")[5];
    expect(colonne(csvGrandLivre(MOUVEMENTS), 2)).toBe('"A"');
    // Un export qui n'écrirait que « B » ferait passer 60 % pour 100 %.
    expect(colonne(csvGrandLivre(MOUVEMENTS), 3)).toBe('"B (60000/100000)"');
    expect(colonne(csvGrandLivre(MOUVEMENTS), 4)).toBe('""');
  });

  it("le CSV place le lettrage entre le crédit et le solde, comme l'écran", () => {
    const lignes = csvGrandLivre(MOUVEMENTS).split("\n");
    expect(lignes[0]).toBe('"Date";"N°";"Libellé";"Débit";"Crédit";"Lettrage";"Solde";"Sens"');
    expect(lignes[2].split(";")[5]).toBe('"A"');
    expect(lignes[3].split(";")[5]).toBe('"B (60000/100000)"');
    expect(lignes[4].split(";")[5]).toBe('""');
  });

  it("le solde et le sens n'ont pas bougé d'une colonne pour autant", () => {
    const premiere = csvGrandLivre(MOUVEMENTS).split("\n")[2];
    expect(premiere.split(";").slice(6)).toEqual(['"100000"', '"D"']);
  });
});

describe("P151 — l'écran (gardes de source)", () => {
  const page = lire("src/pages/Accounting.tsx");
  const bloc = page.slice(page.indexOf("function LedgerView("), page.indexOf("function telechargerCsv("));

  it("la colonne existe entre le crédit et le solde, dans cet ordre", () => {
    const tete = bloc.slice(bloc.indexOf("<thead>"), bloc.indexOf("</thead>"));
    const ordre = [...tete.matchAll(/>([^<>]+)<\/th>/g)].map((m) => m[1]);
    expect(ordre).toEqual(["Date", "N°", "Libellé", "Débit", "Crédit", "Lettrage", "Solde"]);
  });

  it("une lettre pleine et une lettre partielle ne se peignent pas pareil", () => {
    expect(bloc).toContain('tone={l.lettrePartielle === null ? "emerald" : "amber"}');
    expect(bloc).toContain("{fcfa(l.lettrePartielle)} / {fcfa(Math.abs(l.debit - l.credit))}");
  });

  it("le total de la ligne dit combien de mouvements sont lettrés", () => {
    expect(bloc).toContain("{lines.filter((l) => l.lettre).length} lettrée(s)");
  });
});

describe("P151 — démonstration et compatibilité", () => {
  it("le dossier démo porte un lettrage entier et un partiel (P152), lisibles au grand livre", () => {
    const db = seedDatabase();
    const entrees = db.entries.filter((e) => e.companyId === db.companies[0].id);
    const client = mouvementsDuCompte(entrees, "4111");
    const fournisseur = mouvementsDuCompte(entrees, "4011");
    // « A » : la vente et son encaissement, lettrés en entier.
    expect(client.filter((m) => m.lettre === "A" && m.lettrePartielle === null)).toHaveLength(2);
    // « P » : 300 000 sur 590 000, des deux côtés — la colonne le dit.
    const partiels = fournisseur.filter((m) => m.lettrePartielle !== null);
    expect(partiels).toHaveLength(2);
    expect(partiels.map((m) => m.lettrePartielle)).toEqual([300_000, 300_000]);
    const csv = csvGrandLivre(fournisseur);
    expect(csv).toContain('"P (300000/590000)"');
  });

  it("l'export de sélection, lui, ne change pas : cinq colonnes, ni solde ni lettrage", () => {
    const page = lire("src/pages/Accounting.tsx");
    expect(page).toContain("csvGrandLivreCoches(choisies)");
    expect(page).toContain("sans solde : une sélection n'est pas un relevé");
  });
});
