/**
 * P146 — Le grand livre se coche, mais son solde ne se découpe pas.
 *
 * Dernier tableau de Comptabilité sans sélection. Le grand livre a une colonne
 * que personne d'autre n'a — le **solde courant** — et c'est elle qui interdit
 * de recopier les lots des autres écrans : cocher trois lignes ne doit pas
 * changer le solde affiché, et l'export d'une sélection ne doit pas prétendre
 * porter un solde.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { csvGrandLivreCoches, phraseSelectionGrandLivre, resumeSelectionGrandLivre } from "../selectionGrandLivre";
import { csvGrandLivre, mouvementsDuCompte } from "../grandLivreOrdre";
import { basculer, basculerPage, etatPage } from "../selection";
import { seedDatabase } from "../seed";
import type { JournalEntry } from "../types";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");
const normalise = (s: string) => s.replace(/[\u202f\u00a0]/g, " ");

const ligne = (id: string, accountId: string, debit = 0, credit = 0, label = "Pièce") =>
  ({ id, accountId, debit, credit, label, taxCode: null, thirdPartyId: null, analytic: null });
const ecriture = (id: string, number: string, date: string, lignes: ReturnType<typeof ligne>[]): JournalEntry =>
  ({ id, number, journalId: "j1", companyId: "c1", date, label: "Pièce", reference: number, status: "validated", updatedAt: "2026-11-30T10:00:00.000Z", lines: lignes }) as unknown as JournalEntry;

// Une contre-passation : la même écriture porte deux lignes sur le compte 401.
const ECRITURES = [
  ecriture("e1", "VE-001", "2026-03-05", [ligne("l1", "401", 100_000, 0, "Vente A")]),
  ecriture("e2", "VE-002", "2026-04-10", [ligne("l2", "401", 0, 40_000, "Avoir B")]),
  ecriture("e3", "OD-003", "2026-05-02", [ligne("l3a", "401", 5_000, 0, "Rectification"), ligne("l3b", "401", 0, 5_000, "Rectification")]),
];
const LIGNES = mouvementsDuCompte(ECRITURES, "401");
const IDS = LIGNES.map((l) => l.id);

describe("P146 — ce que la sélection pèse", () => {
  it("rien de coché : rien à dire, rien à exporter", () => {
    const r = resumeSelectionGrandLivre(new Set(), LIGNES, IDS);
    expect(r).toEqual({ total: 0, affiches: 0, ecritures: 0, debit: 0, credit: 0, du: null, au: null });
    expect(phraseSelectionGrandLivre(r)).toBe("");
  });

  it("deux lignes cochées : totaux de ce qui part et bornes de dates", () => {
    const r = resumeSelectionGrandLivre(new Set(["l1", "l2"]), LIGNES, IDS);
    expect(r).toMatchObject({ total: 2, affiches: 2, ecritures: 2, debit: 100_000, credit: 40_000 });
    expect(r.du).toBe("2026-03-05");
    expect(r.au).toBe("2026-04-10");
  });

  it("deux lignes d'une même écriture : une seule écriture, deux lignes", () => {
    const r = resumeSelectionGrandLivre(new Set(["l3a", "l3b"]), LIGNES, IDS);
    expect(r.affiches).toBe(2);
    expect(r.ecritures).toBe(1);
    expect(normalise(phraseSelectionGrandLivre(r))).toBe("2 lignes cochées · 1 écriture");
  });

  it("une ligne cochée puis sortie de la vue (période) se dit, et ne part pas", () => {
    const visibles = ["l1"];
    const r = resumeSelectionGrandLivre(new Set(["l1", "l2"]), LIGNES, visibles);
    expect(r.total).toBe(2);
    expect(r.affiches).toBe(1);
    expect(r.debit).toBe(100_000);
    expect(normalise(phraseSelectionGrandLivre(r))).toBe("2 lignes cochées · 1 affichée(s) seulement · 1 écriture");
  });

  it("la case d'en-tête ne coche que ce qui est affiché", () => {
    const vues = ["l1", "l2"];
    const toutes = basculerPage(new Set(), vues);
    expect(etatPage(toutes, vues)).toBe("toutes");
    expect(etatPage(toutes, IDS)).toBe("partielle");
    expect([...toutes].sort()).toEqual(["l1", "l2"]);
    // Un second clic décoche exactement les mêmes lignes.
    expect(basculerPage(toutes, vues).size).toBe(0);
    expect(basculer(new Set(["l1"]), "l1").size).toBe(0);
  });
});

describe("P146 — ce que l'export d'une sélection contient", () => {
  it("cinq colonnes, sans solde : une sélection n'est pas un relevé", () => {
    const entete = csvGrandLivreCoches(LIGNES).split("\n")[0];
    expect(entete).toBe('"Date";"N° écriture";"Libellé";"Débit";"Crédit"');
    expect(entete.toLowerCase()).not.toContain("solde");
  });

  it("une ligne par ligne cochée, avec le numéro d'écriture", () => {
    const csv = csvGrandLivreCoches([LIGNES[0], LIGNES[2], LIGNES[3]]);
    const lignesCsv = csv.split("\n");
    expect(lignesCsv).toHaveLength(4);
    expect(lignesCsv[1]).toBe('"2026-03-05";"VE-001";"Vente A";"100000";"0"');
    // Les deux lignes de la contre-passation partent, chacune avec le même numéro.
    expect(lignesCsv[2]).toBe('"2026-05-02";"OD-003";"Rectification";"5000";"0"');
    expect(lignesCsv[3]).toBe('"2026-05-02";"OD-003";"Rectification";"0";"5000"');
  });

  it("hors sélection, l'export du compte garde ses huit colonnes et son solde", () => {
    const compte = csvGrandLivre(LIGNES).split("\n")[0];
    expect(compte).toContain('"Solde"');
    expect(compte).toContain('"Sens"');
  });

  it("un libellé à guillemets ne casse pas le fichier", () => {
    const csv = csvGrandLivreCoches([{ id: "x", entryId: "e", date: "2026-03-05", numero: "VE-001", label: 'Vente "A"', debit: 1, credit: 0 }]);
    expect(csv.split("\n")[1]).toBe('"2026-03-05";"VE-001";"Vente ""A""";"1";"0"');
  });
});

describe("P146 — l'écran du grand livre (gardes)", () => {
  const page = lire("src/pages/Accounting.tsx");
  const debut = page.indexOf("function LedgerView(");
  const bloc = page.slice(debut, page.indexOf("function telechargerCsv("));

  it("une case par ligne, nommée par son numéro et sa date", () => {
    expect(bloc).toContain("aria-label={`Sélectionner la ligne ${l.numero} du ${l.date}`}");
    expect(bloc).toContain("aria-label=\"Sélectionner toutes les lignes affichées du grand livre\"");
    expect(bloc).toContain("enteteSelRef.current.indeterminate = etatEntete === \"partielle\";");
  });

  it("Échap efface la sélection", () => {
    expect(bloc).toContain('if (e.key === "Escape") setSel(new Set());');
  });

  it("la sélection ne filtre ni les lignes, ni les totaux, ni le solde final", () => {
    expect(bloc).toContain("const totalD = lines.reduce((s, l) => s + l.debit, 0);");
    expect(bloc).toContain("const soldeFin = soldeGrandLivre(lines);");
    // Les totaux ne consultent jamais `sel` : la garde cherche une réduction sur la sélection.
    expect(bloc).not.toContain("lines.filter((l) => sel.has(l.id)).reduce");
    expect(bloc).toContain("const choisies = lines.filter((l) => sel.has(l.id));");
  });

  it("l'export du compte n'est pas l'export de la sélection", () => {
    expect(bloc).toContain("csvGrandLivre(lines)");
    expect(bloc).toContain("csvGrandLivreCoches(choisies)");
    expect(bloc).toContain("sans solde : une sélection n'est pas un relevé");
  });
});

describe("P146 — sur la démonstration", () => {
  it("cocher toutes les lignes affichées d'un compte n'en change ni le total ni le solde", () => {
    const db = seedDatabase();
    const entries = db.entries.filter((e) => e.companyId === db.companies[0].id);
    const mouvementes = new Set(entries.flatMap((e) => (e.status === "validated" ? e.lines.map((l) => l.accountId) : [])));
    let verifie = 0;
    for (const code of mouvementes) {
      const lignes = mouvementsDuCompte(entries, code);
      if (lignes.length === 0) continue;
      const ids = lignes.map((l) => l.id);
      const sel = basculerPage(new Set(), ids);
      const r = resumeSelectionGrandLivre(sel, lignes, ids);
      const debit = lignes.reduce((s, l) => s + l.debit, 0);
      const credit = lignes.reduce((s, l) => s + l.credit, 0);
      expect(r.debit).toBe(debit);
      expect(r.credit).toBe(credit);
      expect(r.affiches).toBe(ids.length);
      // L'export de la sélection n'a jamais plus de colonnes que l'export du compte.
      expect(csvGrandLivreCoches(lignes).split("\n")[0].split(";")).toHaveLength(5);
      // P151 — le lettrage ajoute une colonne au grand livre du compte (8), la
      // sélection reste à 5 : elle n'emporte ni solde ni lettrage.
      expect(csvGrandLivre(lignes).split("\n")[0].split(";")).toHaveLength(8);
      verifie += 1;
    }
    expect(verifie).toBeGreaterThan(0);
  });
});
