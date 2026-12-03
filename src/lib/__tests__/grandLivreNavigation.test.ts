/**
 * P144 — Le grand livre se parcourt, et ses lignes ouvrent leur écriture.
 *
 * Reste de la P111/P124 : « le grand livre garde la navigation native ». La
 * balance (P123-P124), le plan comptable (P126), les tiers (P125) et le journal
 * (P96) se parcourent aux flèches et s'ouvrent avec Entrée ; le grand livre,
 * non : ses lignes n'étaient même pas dans l'ordre de tabulation, sa table
 * n'avait pas de nom accessible, et rien ne menait de la ligne à l'écriture qui
 * la porte — alors que c'est le geste suivant dans un audit.
 *
 * L'ordre, lui, ne bouge pas : la P128 a décidé qu'un grand livre suit le
 * journal, parce que trier ferait mentir son solde courant.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { mouvementsDuCompte, soldeGrandLivre } from "../grandLivreOrdre";
import { gesteTableau, prochainIndex } from "../navigationTableau";
import { seedDatabase } from "../seed";
import type { JournalEntry } from "../types";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

const ligne = (id: string, accountId: string, debit = 0, credit = 0) =>
  ({ id, accountId, debit, credit, label: "", taxCode: null, thirdPartyId: null, analytic: null });

const ecriture = (id: string, number: string, date: string, lignes: ReturnType<typeof ligne>[]): JournalEntry =>
  ({
    id, number, journalId: "j1", companyId: "c1", date, label: "Pièce", reference: number,
    status: "validated", updatedAt: "2026-11-30T10:00:00.000Z", lines: lignes,
  }) as unknown as JournalEntry;

describe("P144 — chaque mouvement sait d'où il vient", () => {
  const ecritures = [
    ecriture("e1", "VE-001", "2026-03-05", [ligne("l1", "401", 0, 100_000)]),
    ecriture("e2", "VE-002", "2026-04-10", [ligne("l2", "401", 40_000, 0)]),
    ecriture("e3", "VE-003", "2026-05-20", [ligne("l3", "512", 500, 0)]),
  ];

  it("porte l'identifiant de l'écriture qui contient la ligne", () => {
    expect(mouvementsDuCompte(ecritures, "401").map((m) => m.entryId)).toEqual(["e1", "e2"]);
    expect(mouvementsDuCompte(ecritures, "512").map((m) => m.entryId)).toEqual(["e3"]);
  });

  it("deux lignes d'une même écriture partagent leur entryId, pas leur id", () => {
    const double = [ecriture("e9", "VE-009", "2026-06-01", [ligne("la", "601", 10, 0), ligne("lb", "601", 20, 0)])];
    const m = mouvementsDuCompte(double, "601");
    expect(m.map((x) => x.id)).toEqual(["la", "lb"]);
    expect(new Set(m.map((x) => x.entryId))).toEqual(new Set(["e9"]));
  });

  it("l'ordre du journal est intact, solde courant compris (règle P128)", () => {
    const m = mouvementsDuCompte(ecritures, "401");
    expect(m.map((x) => x.date)).toEqual(["2026-03-05", "2026-04-10"]);
    expect(m.map((x) => x.solde)).toEqual([-100_000, -60_000]);
    expect(soldeGrandLivre(m)).toBe(-60_000);
  });

  it("sur la démonstration, tout mouvement porte une écriture existante", () => {
    const db = seedDatabase();
    const entries = db.entries.filter((e) => e.companyId === db.companies[0].id);
    const mouvementes = new Set(entries.flatMap((e) => (e.status === "validated" ? e.lines.map((l) => l.accountId) : [])));
    let total = 0;
    for (const code of mouvementes) {
      for (const m of mouvementsDuCompte(entries, code)) {
        expect(entries.some((e) => e.id === m.entryId)).toBe(true);
        total += 1;
      }
    }
    expect(total).toBeGreaterThan(0);
  });
});

describe("P144 — le parcours au clavier est celui des autres tableaux", () => {
  it("les flèches bornent le déplacement, Début et Fin vont aux extrémités", () => {
    expect(prochainIndex(1, "ArrowDown", 3)).toBe(2);
    expect(prochainIndex(2, "ArrowDown", 3)).toBe(2);
    expect(prochainIndex(0, "ArrowUp", 3)).toBe(0);
    expect(prochainIndex(1, "Home", 3)).toBe(0);
    expect(prochainIndex(1, "End", 3)).toBe(2);
  });

  it("Entrée ouvre, mais seulement depuis la ligne elle-même", () => {
    expect(gesteTableau("Enter", true)).toBe("ouvrir");
    // Un focus dans un contrôle de la ligne (case, bouton) ne déclenche rien.
    expect(gesteTableau("Enter", false)).toBe("laisser");
  });

  it("PageDown n'est pas détourné : le défilement reste au navigateur", () => {
    expect(gesteTableau("PageDown", true)).toBe("laisser");
    expect(gesteTableau("PageUp", true)).toBe("laisser");
    expect(gesteTableau("Tab", true)).toBe("laisser");
  });
});

describe("P144 — l'écran du grand livre (gardes de source)", () => {
  const page = lire("src/pages/Accounting.tsx");

  it("la table porte un nom accessible qui dit comment la parcourir", () => {
    expect(page).toContain("aria-label={`Grand livre du compte ${acc} — parcourez les lignes avec les flèches, ouvrez l'écriture avec Entrée`}");
  });

  it("une seule ligne est tabulable, et les flèches la déplacent", () => {
    expect(page).toContain("tabIndex={index === focusCourant ? 0 : -1}");
    expect(page).toContain("const geste = gesteTableau(e.key, e.target === e.currentTarget);");
    expect(page).toContain("lignesRef.current[suivant]?.focus();");
  });

  it("Entrée ouvre l'écriture, par le même éditeur que le journal", () => {
    expect(page).toContain("if (onOuvrirEcriture) onOuvrirEcriture(lines[index].entryId);");
    expect(page).toContain("onOuvrirEcriture={(entryId: string) => {");
    expect(page).toContain("if (e) { setEditing(e); setEditorOpen(true); }");
  });

  it("l'ordre du journal n'est pas devenu un réglage : aucune colonne triable", () => {
    const debut = page.indexOf("function LedgerView(");
    const fin = page.indexOf("function telechargerCsv(");
    const bloc = page.slice(debut, fin);
    expect(bloc).not.toContain("SortableTh");
    expect(bloc).not.toContain("toggleSort");
  });
});
