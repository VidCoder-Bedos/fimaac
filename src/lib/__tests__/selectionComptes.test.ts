/**
 * P142 — Le plan comptable se coche.
 *
 * Dernier grand tableau de Comptabilité sans sélection, après le journal (P96),
 * la balance (P123) et les tiers (P139). Deux précautions propres au plan :
 * ce qui est **replié** n'est pas sélectionnable (la liste vient de
 * `comptesAffiches`), et le seul lot honnête est un **export** — un compte ne se
 * valide pas, ne se rejette pas, ne se supprime pas.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { csvComptes, resumeSelectionComptes } from "../selectionComptes";
import { comptesAffiches } from "../planComptableVisible";
import { basculer, basculerPage, etatPage } from "../selection";
import { seedDatabase } from "../seed";
import type { Account } from "../types";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

const C = (code: string, label: string, classe: number, imputable = true, sens: "Débit" | "Crédit" = "Débit") => ({
  code, label, classe, sens, imputable,
});

const COMPTES = [
  C("401", "Fournisseurs", 4, false, "Crédit"),
  C("4011", "Fournisseurs - Togo", 4, true, "Crédit"),
  C("411", "Clients", 4, false),
  C("601", "Achats de marchandises", 6, true),
];

describe("P142 — ce que la sélection pèse", () => {
  it("compte imputables et titres, et n'additionne que les comptes affichés", () => {
    const r = resumeSelectionComptes(new Set(["401", "4011", "411", "601"]), COMPTES, ["401", "4011", "601"]);
    expect(r).toEqual({ total: 4, affiches: 3, imputables: 2, titres: 1, classes: [4, 6] });
  });

  it("les classes sortent triées, une fois chacune, quel que soit l'ordre reçu", () => {
    // Ordre volontairement inverse : 6 avant 4.
    const desordre = [C("601", "Achats", 6), C("4011", "Fournisseurs", 4), C("401", "Fournisseurs (titre)", 4, false)];
    const r = resumeSelectionComptes(new Set(["601", "4011", "401"]), desordre, ["601", "4011", "401"]);
    expect(r.classes).toEqual([4, 6]);
  });

  it("cochée mais repliée : la barre le dit, l'export n'emporte rien", () => {
    const r = resumeSelectionComptes(new Set(["601"]), COMPTES, []);
    expect(r.total).toBe(1);
    expect(r.affiches).toBe(0);
    expect(r.classes).toEqual([]);
  });

  it("une sélection vide ne pèse rien", () => {
    expect(resumeSelectionComptes(new Set(), COMPTES, ["401"])).toEqual({ total: 0, affiches: 0, imputables: 0, titres: 0, classes: [] });
  });

  it("les mêmes règles que le journal, la balance et les tiers (P96/P123/P139)", () => {
    let sel = basculer(new Set<string>(), "401");
    expect(etatPage(sel, ["401", "411"])).toBe("partielle");
    sel = basculerPage(sel, ["401", "411"]);
    expect(etatPage(sel, ["401", "411"])).toBe("toutes");
  });
});

describe("P142 — le CSV du plan comptable", () => {
  it("l'en-tête est celui du dépôt, et une liste vide reste lisible", () => {
    expect(csvComptes([])).toBe('"Compte";"Libellé";"Classe";"Sens";"Imputable"');
  });

  it("une ligne par compte, sens et imputabilité en clair", () => {
    const lignes = csvComptes(COMPTES).split("\n").slice(1);
    expect(lignes[0]).toBe('"401";"Fournisseurs";"4";"Crédit";"Non"');
    expect(lignes[1]).toBe('"4011";"Fournisseurs - Togo";"4";"Crédit";"Oui"');
    expect(lignes).toHaveLength(4);
  });

  it("sur la démonstration, exporter une classe produit une ligne par compte affiché", () => {
    const db = seedDatabase();
    const classe4 = comptesAffiches(db.accounts, 4, "");
    expect(classe4.length).toBeGreaterThan(0);
    const lignes = classe4.map((a) => ({
      code: a.code,
      label: a.label,
      classe: a.classNumber,
      sens: (a.normalBalance === "debit" ? "Débit" : "Crédit") as "Débit" | "Crédit",
      imputable: a.postable,
    }));
    const csv = csvComptes(lignes);
    expect(csv.split("\n")).toHaveLength(lignes.length + 1);
    const resume = resumeSelectionComptes(new Set(lignes.map((l) => l.code)), lignes, lignes.map((l) => l.code));
    expect(resume.affiches).toBe(lignes.length);
    expect(resume.classes).toEqual([4]);
    expect(resume.imputables + resume.titres).toBe(lignes.length);
  });

  it("un libellé contenant un guillemet est échappé", () => {
    expect(csvComptes([C("401", 'Fournisseurs "divers"', 4)])).toContain('"Fournisseurs ""divers"""');
  });
});

describe("P142 — ce qui est replié n'est pas sélectionnable", () => {
  const compte = (code: string, classe: number): Account =>
    ({ code, label: `Compte ${code}`, classNumber: classe, parentCode: null, type: "account", normalBalance: "debit", postable: true }) as Account;
  const plan = [compte("101", 1), compte("4011", 4), compte("601", 6)];

  it("une classe ouverte donne ses seuls comptes", () => {
    expect(comptesAffiches(plan, 4, "").map((a) => a.code)).toEqual(["4011"]);
  });

  it("tout replié n'affiche rien : la barre ne peut donc pas tout cocher", () => {
    expect(comptesAffiches(plan, null, "")).toEqual([]);
  });

  it("une recherche ouvre tout ce qu'elle trouve", () => {
    expect(comptesAffiches(plan, null, "6").map((a) => a.code)).toEqual(["601"]);
  });
});

describe("P142 — l'écran du plan comptable passe par cette sélection (garde de source)", () => {
  const source = lire("src/pages/Accounting.tsx");

  it("la sélection suit les comptes affichés, jamais le plan entier", () => {
    expect(source).toContain("const codesAffiches = visibles.map((a) => a.code);");
    expect(source).toContain("const etatEntete = etatPage(sel, codesAffiches);");
    expect(source).toContain("const resumeSel = resumeSelectionComptes(sel, lignesExport, codesAffiches);");
  });

  it("les cases sont nommées et la case d'en-tête devient indéterminée", () => {
    expect(source).toContain('aria-label="Sélectionner tous les comptes affichés"');
    expect(source).toContain("aria-label={`Sélectionner le compte ${a.code}`}");
    expect(source).toContain("enteteSelRef.current.indeterminate = etatEntete === \"partielle\";");
    expect(source).toContain("setSel(basculerPage(sel, codesAffiches))");
    expect(source).toContain("setSel(basculer(sel, a.code))");
  });

  it("le seul lot est un export, et il n'emporte que les comptes affichés", () => {
    expect(source).toContain("const lignes = lignesExport.filter((l) => sel.has(l.code));");
    expect(source).toContain("csvComptes(lignes)");
    expect(source).toContain("Exporter la sélection");
    expect(source).toContain("disabled={resumeSel.affiches === 0}");
  });

  it("la barre dit imputables, titres et classes", () => {
    expect(source).toContain("{resumeSel.imputables} imputable");
    expect(source).toContain("{resumeSel.titres} titre");
    expect(source).toContain("{resumeSel.classes.join(\", \")}");
  });

  it("Échap efface la sélection", () => {
    expect(source).toContain('if (e.key === "Escape") setSel(new Set());');
  });
});
