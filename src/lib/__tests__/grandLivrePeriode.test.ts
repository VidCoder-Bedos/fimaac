/**
 * P145 — Le grand livre d'une période, avec son solde d'ouverture.
 *
 * Le grand livre se lisait entier. Filtrer ses lignes à l'œil « à partir de
 * mars » aurait été faux : la première ligne de mars aurait continué de porter
 * le solde **depuis l'origine du compte** — un grand livre tronqué qui ment sur
 * sa colonne de solde. Ici l'ouverture est calculée et les soldes sont rebasés.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { mouvementsDansFenetre, resumerFenetre } from "../grandLivrePeriode";
import { mouvementsDuCompte } from "../grandLivreOrdre";
import { seedDatabase } from "../seed";
import type { JournalEntry } from "../types";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");
const normalise = (s: string) => s.replace(/[\u202f\u00a0]/g, " ");

const ligne = (id: string, accountId: string, debit = 0, credit = 0) =>
  ({ id, accountId, debit, credit, label: "", taxCode: null, thirdPartyId: null, analytic: null });
const ecriture = (id: string, date: string, lignes: ReturnType<typeof ligne>[]): JournalEntry =>
  ({ id, number: id.toUpperCase(), journalId: "j1", companyId: "c1", date, label: "Pièce", reference: id, status: "validated", updatedAt: "2026-11-30T10:00:00.000Z", lines: lignes }) as unknown as JournalEntry;

// 401 : +100 000 (05/03), −40 000 (10/03), +10 000 (02/04)
const ECRITURES = [
  ecriture("e1", "2026-03-05", [ligne("l1", "401", 100_000, 0)]),
  ecriture("e2", "2026-03-10", [ligne("l2", "401", 0, 40_000)]),
  ecriture("e3", "2026-04-02", [ligne("l3", "401", 10_000, 0)]),
];
const MOUVEMENTS = mouvementsDuCompte(ECRITURES, "401");

describe("P145 — la fenêtre et sa validité", () => {
  const ids = (du: string, au: string) => mouvementsDansFenetre(MOUVEMENTS, du, au).lignes.map((m) => m.id);

  it("une fenêtre vide montre tout, une borne seule coupe d'un côté", () => {
    expect(ids("", "")).toEqual(["l1", "l2", "l3"]);
    expect(ids("2026-03-06", "")).toEqual(["l2", "l3"]);
    expect(ids("", "2026-03-06")).toEqual(["l1"]);
  });

  it("une date illisible ne filtre rien (un filtre muet vaut mieux qu'un livre vide)", () => {
    expect(ids("01/03/2026", "")).toEqual(["l1", "l2", "l3"]);
    expect(ids("2026-3-1", "")).toEqual(["l1", "l2", "l3"]);
  });

  it("un ordre inversé ne filtre rien — et ne renumérote rien", () => {
    const r = mouvementsDansFenetre(MOUVEMENTS, "2026-04-30", "2026-03-01");
    expect(r.lignes.map((m) => m.id)).toEqual(["l1", "l2", "l3"]);
    expect(r.ouverture).toBe(0);
    expect(r.horsFenetre).toBe(0);
    expect(r.lignes.map((m) => m.solde)).toEqual(MOUVEMENTS.map((m) => m.solde));
  });
});

describe("P145 — l'ouverture et les soldes du compte", () => {
  it("la période de mars porte son ouverture (0) et ses deux mouvements", () => {
    const r = mouvementsDansFenetre(MOUVEMENTS, "2026-03-01", "2026-03-31");
    expect(r.lignes.map((m) => m.id)).toEqual(["l1", "l2"]);
    expect(r.ouverture).toBe(0);
    expect(r.lignes.map((m) => m.solde)).toEqual([100_000, 60_000]);
    expect(r.horsFenetre).toBe(1);
  });

  it("la période d'avril porte l'ouverture de mars et un solde rebasé", () => {
    const r = mouvementsDansFenetre(MOUVEMENTS, "2026-04-01", "2026-04-30");
    expect(r.ouverture).toBe(60_000);
    expect(r.lignes.map((m) => m.id)).toEqual(["l3"]);
    // Le solde reste le solde cumulé du compte (une somme ne change pas parce
    // qu'on la coupe) ; c'est l'ouverture annoncée qui rend la période lisible.
    expect(r.lignes[0].solde).toBe(70_000);
    expect(r.horsFenetre).toBe(2);
  });

  it("borne basse seule : tout ce qui suit, soldes d'origine", () => {
    const r = mouvementsDansFenetre(MOUVEMENTS, "2026-03-10", "");
    expect(r.ouverture).toBe(100_000);
    expect(r.lignes.map((m) => m.solde)).toEqual([60_000, 70_000]);
  });

  it("une période sans mouvement a quand même une ouverture", () => {
    const r = mouvementsDansFenetre(MOUVEMENTS, "2026-02-01", "2026-02-28");
    expect(r.lignes).toEqual([]);
    expect(r.ouverture).toBe(0);
    expect(r.horsFenetre).toBe(3);
  });

  it("le total de la période plus l'ouverture égale le solde final du compte", () => {
    const r = mouvementsDansFenetre(MOUVEMENTS, "2026-03-06", "2026-04-30");
    const dernier = r.ouverture + r.lignes.reduce((s, m) => s + m.debit - m.credit, 0);
    expect(dernier).toBe(MOUVEMENTS[MOUVEMENTS.length - 1].solde);
  });
});

describe("P145 — ce que l'écran dit de la fenêtre", () => {
  const r = mouvementsDansFenetre(MOUVEMENTS, "2026-03-01", "2026-03-31");

  it("sans fenêtre posée, il n'y a rien à dire", () => {
    expect(resumerFenetre("", "", mouvementsDansFenetre(MOUVEMENTS))).toBeNull();
  });

  it("la phrase nomme les bornes, l'ouverture et ce qui reste dehors", () => {
    const phrase = normalise(resumerFenetre("2026-03-01", "2026-03-31", r)!);
    expect(phrase).toContain("du 2026-03-01 au 2026-03-31");
    expect(phrase).toContain("2 mouvement(s)");
    expect(phrase).toContain("solde d'ouverture 0 FCFA (nul)");
    expect(phrase).toContain("1 mouvement(s) hors période");
  });

  it("le sens de l'ouverture se lit (débiteur / créditeur)", () => {
    const avril = mouvementsDansFenetre(MOUVEMENTS, "2026-04-01", "2026-04-30");
    expect(normalise(resumerFenetre("2026-04-01", "2026-04-30", avril)!)).toContain("débiteur");
    expect(normalise(resumerFenetre("", "2026-03-01", mouvementsDansFenetre(MOUVEMENTS, "", "2026-03-01"))!))
      .toContain("jusqu'au 2026-03-01");
  });
});

describe("P145 — la démonstration et l'écran (gardes)", () => {
  it("sur la démo, une fenêtre d'un mois partiel rebase sans perdre le solde final", () => {
    const db = seedDatabase();
    const entries = db.entries.filter((e) => e.companyId === db.companies[0].id);
    const mouvementes = new Set(entries.flatMap((e) => (e.status === "validated" ? e.lines.map((l) => l.accountId) : [])));
    let verifie = 0;
    for (const code of mouvementes) {
      const tous = mouvementsDuCompte(entries, code);
      if (tous.length === 0) continue;
      const r = mouvementsDansFenetre(tous, tous[0].date, tous[Math.floor(tous.length / 2)].date);
      const cumul = r.ouverture + r.lignes.reduce((s, m) => s + m.debit - m.credit, 0);
      expect(cumul).toBe(r.lignes.length ? r.lignes[r.lignes.length - 1].solde : r.ouverture);
      verifie += 1;
    }
    expect(verifie).toBeGreaterThan(0);
  });

  const page = lire("src/pages/Accounting.tsx");

  it("la fenêtre vit dans l'adresse et pilote le calcul", () => {
    expect(page).toContain('const [du, setDu] = useRechercheUrl("du", 10);');
    expect(page).toContain('const [au, setAu] = useRechercheUrl("au", 10);');
    expect(page).toContain("const periode = mouvementsDansFenetre(tous, du, au);");
  });

  it("l'ouverture est annoncée, et l'export emporte la fenêtre", () => {
    expect(page).toContain("{resumePeriode}");
    expect(page).toContain('aria-label="Grand livre à partir du"');
    expect(page).toContain('aria-label="Grand livre jusqu\'au"');
    expect(page).toContain("csvGrandLivre(lines)");
  });

  it("retirer la période rend un grand livre entier", () => {
    expect(page).toContain('onClick={() => { setDu(""); setAu(""); }}');
    expect(page).toContain("retirer la période");
  });
});
