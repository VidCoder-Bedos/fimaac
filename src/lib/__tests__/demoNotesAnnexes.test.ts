/**
 * P153 — Le dossier de démonstration a une note annexe saisie.
 *
 * Reste du point 2 de l'inventaire : « noter la saisie des notes de la liasse /
 * du dossier démo ». Mesure avant d'écrire : `manualNotes: []` dans le seed —
 * les 15 notes qui ne se déduisent d'aucune balance (dirigeants, effectifs,
 * engagements hors bilan…) restaient « à compléter » pour toujours, et l'écran
 * de saisie n'avait jamais servi sur le dossier d'exemple.
 *
 * Règle : **une démonstration montre un dossier tenu, pas un dossier vierge** —
 * une note complète, datée, attribuée ; les autres restent à compléter, c'est
 * le sujet du produit.
 */
import { describe, expect, it } from "vitest";
import { buildNotesAnnex } from "../notesAnnex";
import { describeCompletion, filledRowCount, isNoteComplete, manualNotesFor } from "../manualNotes";
import { seedDatabase } from "../seed";

const db = seedDatabase();
const company = db.companies[0];
const exercise = String(new Date().getFullYear());
const saved = manualNotesFor(db.manualNotes, company.id, exercise);

const annexe = (manualValues = saved) =>
  buildNotesAnnex({ n: [], n1: [], accounts: db.accounts, companyName: company.name, exercise, manualValues });

describe("P153 — la note saisie de la démonstration", () => {
  it("existe, sur le bon dossier et le bon exercice", () => {
    expect(db.manualNotes).toHaveLength(1);
    expect(db.manualNotes[0]).toMatchObject({ companyId: company.id, exercise, code: "NOTE_23", authorId: "user-accountant" });
    expect(saved.has("NOTE_23")).toBe(true);
  });

  it("est complète : toutes ses lignes attendues portent une valeur N", () => {
    const note = saved.get("NOTE_23")!;
    expect(filledRowCount(note.rows)).toBe(5);
    expect(isNoteComplete(note.rows)).toBe(true);
    // Des effectifs, pas des montants : les valeurs restent de petits entiers.
    expect(note.rows.map((r) => r.n)).toEqual([12, 14, 13, 3, 10]);
    expect(note.rows.every((r) => (r.n1 ?? 0) > 0)).toBe(true);
  });

  it("les autres notes restent à compléter — la démonstration ne ment pas", () => {
    expect([...saved.keys()]).toEqual(["NOTE_23"]);
  });

  it("la liasse calcule la note depuis la saisie, sans la confondre avec un calcul", () => {
    // NOTE_23 fait partie des notes « à saisie manuelle » : elle vit dans la
    // liste `manualNotes`, pas dans celle des notes calculées.
    const note = annexe().manualNotes.find((n) => n.code === "NOTE_23");
    expect(note).toBeDefined();
    expect(note!.entered).toBe(true);
    expect(note!.manual).toBe(true);
    // Les valeurs affichées sont celles du seed, pas des zéros calculés.
    expect(note!.rows[0].n).toBe(12);
  });

  it("la phrase de complétion progresse d'une note grâce à cette saisie", () => {
    const avant = describeCompletion(annexe(new Map()).manualNotes);
    const apres = describeCompletion(annexe().manualNotes);
    expect(avant).not.toBe(apres);
    expect(apres).toContain("1");
  });
});
