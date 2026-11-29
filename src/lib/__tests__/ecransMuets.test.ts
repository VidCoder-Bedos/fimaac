/**
 * P60 — aucun écran n'est muet devant un dossier vide.
 *
 * La P39 avait donné à chaque écran la capacité de dire **ce qui manque** (les
 * six étapes du parcours d'amorçage), mais seuls les écritures, la liasse et la
 * fiscalité s'en servaient. Quatre écrans restaient déclarés dans le catalogue
 * sans jamais l'appeler : états financiers, paie, banque, note. Ce test tient
 * les deux bouts : la règle (chaque écran est branché) et le comportement (la
 * phrase nomme le premier manque).
 */
import { describe, expect, it, beforeEach } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { getDB, resetDB, mutate } from "../store";
import { seedDatabase } from "../seed";
import { missingFor, SCREEN_LABELS, SCREEN_PREREQUISITES, type ScreenId } from "../emptyStates";
import { computeOnboarding } from "../onboarding";

const PAGES = join(process.cwd(), "src/pages");
const SOURCE = readdirSync(PAGES)
  .filter((f) => f.endsWith(".tsx"))
  .map((f) => readFileSync(join(PAGES, f), "utf8"))
  .join("\n");

const sleep = (ms = 120) => new Promise((r) => setTimeout(r, ms));

describe("branchement des écrans sur le parcours d'amorçage (P60)", () => {
  const screens = Object.keys(SCREEN_PREREQUISITES) as ScreenId[];

  it("chaque écran du catalogue appelle réellement `missingFor`", () => {
    const muets = screens.filter((s) => !SOURCE.includes(`missingFor("${s}"`));
    expect(muets).toEqual([]);
  });

  it("chaque écran a un libellé et au moins un prérequis", () => {
    for (const s of screens) {
      expect(SCREEN_LABELS[s].length).toBeGreaterThan(0);
      expect(SCREEN_PREREQUISITES[s].length).toBeGreaterThan(0);
    }
  });
});

describe("ce que disent les écrans nouvellement branchés (P60)", () => {
  beforeEach(() => {
    resetDB();
    seedDatabase();
  });

  it("le dossier de démonstration est complet : aucun conseil parasite", () => {
    const db = getDB();
    const cid = db.companies[0].id;
    expect(computeOnboarding(db, cid).steps.filter((s) => s.status !== "done")).toEqual([]);
    for (const s of Object.keys(SCREEN_PREREQUISITES) as ScreenId[]) {
      expect(missingFor(s, db, cid)).toBeNull();
    }
  });

  it("états financiers : un dossier sans écriture nomme l'étape « écritures »", async () => {
    const cid = getDB().companies[0].id;
    mutate((s) => { s.entries = s.entries.filter((e) => e.companyId !== cid); });
    await sleep();
    const db = getDB();
    const manque = missingFor("etats", db, cid)!;
    expect(manque.message).toContain("les comptes annuels");
    expect(manque.message).toContain("il manque d'abord");
    expect(manque.step.id).toBe("ecritures");
    expect(manque.href).toBeTruthy();
    expect(manque.cta).toBeTruthy();
  });

  it("paie et banque : sans entreprise identifiée, c'est « entreprise » qui manque", async () => {
    mutate((s) => { s.companies = s.companies.map((c) => ({ ...c, nif: "" })); });
    await sleep();
    const vide = getDB();
    for (const ecran of ["paie", "banque"] as ScreenId[]) {
      const manque = missingFor(ecran, vide, null)!;
      expect(manque.step.id).toBe("entreprise");
      expect(manque.message).toContain(`Pour ${SCREEN_LABELS[ecran]}`);
      // Aucun écran ne renvoie vers un lien vide.
      expect(manque.href.startsWith("/app")).toBe(true);
    }
    // Un dossier complété ne déclenche plus rien.
    mutate((s) => { s.companies = s.companies.map((c) => (c.id === vide.companies[0].id ? { ...c, nif: "1000001" } : c)); });
    await sleep();
    expect(missingFor("banque", getDB(), vide.companies[0].id)).toBeNull();
  });

  it("note : la note annexe exige entreprise et exercice, pas les contrôles", () => {
    expect(SCREEN_PREREQUISITES.note).toEqual(["entreprise", "exercice"]);
    const db = getDB();
    expect(missingFor("note", db, db.companies[0].id)).toBeNull();
  });

  it("les écrans déjà branchés (écritures, liasse, fiscalité) le restent", () => {
    for (const s of ["ecritures", "liasse", "fiscalite"] as ScreenId[]) {
      expect(SOURCE.includes(`missingFor("${s}"`)).toBe(true);
    }
  });
});
