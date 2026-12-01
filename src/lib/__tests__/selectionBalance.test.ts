/**
 * P123 — La balance se coche, et un lot qui ne modifie rien emporte.
 *
 * Défauts mesurés avant ce lot : la balance était le dernier grand tableau sans
 * sélection (le journal l'a depuis P96), donc « exporter la balance de ces cinq
 * comptes » demandait cinq allers-retours dans la fiche de compte ; et rien ne
 * disait ce qu'une sélection pèse quand une partie est filtrée hors de la vue.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { csvBalance, resumeSelectionBalance } from "../selectionBalance";
import { basculer, basculerPage, etatPage, selectionnables } from "../selection";
import { seedDatabase } from "../seed";
import { trialBalance } from "../accounting";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

const L = (code: string, debit: number, credit: number) => ({
  code,
  label: `Compte ${code}`,
  debit,
  credit,
  soldeDebit: Math.max(0, debit - credit),
  soldeCredit: Math.max(0, credit - debit),
});

const LIGNES = [L("401", 800_000, 0), L("411", 0, 2_000_000), L("601", 300_000, 0)];

describe("P123 > ce que la sélection pèse", () => {
  it("trois comptes cochés et affichés : les quatre totaux sont ceux des lignes", () => {
    const sel = new Set(["401", "411", "601"]);
    const r = resumeSelectionBalance(sel, LIGNES, ["401", "411", "601"]);
    expect(r).toEqual({ total: 3, affiches: 3, debit: 1_100_000, credit: 2_000_000, soldeDebit: 1_100_000, soldeCredit: 2_000_000 });
  });

  it("cocher puis filtrer ne perd pas la sélection, mais l'export dit ce qu'il emporte", () => {
    const sel = new Set(["401", "411", "601"]);
    const r = resumeSelectionBalance(sel, LIGNES, ["601"]); // filtre « classe 6 »
    expect(r.total).toBe(3);
    expect(r.affiches).toBe(1);
    expect(r.debit).toBe(300_000); // seules les lignes affichées comptent
    expect(r.credit).toBe(0);
  });

  it("une sélection entièrement hors vue pèse zéro, et le dit", () => {
    const r = resumeSelectionBalance(new Set(["999"]), LIGNES, ["401"]);
    expect(r.total).toBe(1);
    expect(r.affiches).toBe(0);
    expect(r.debit + r.credit).toBe(0);
  });

  it("aucune sélection : tout est à zéro, sans erreur", () => {
    expect(resumeSelectionBalance(new Set(), LIGNES, ["401"])).toEqual({ total: 0, affiches: 0, debit: 0, credit: 0, soldeDebit: 0, soldeCredit: 0 });
  });

  it("la sélection de la balance utilise les mêmes règles que le journal (P96)", () => {
    let sel = basculer(new Set<string>(), "401");
    expect(etatPage(sel, ["401", "411"])).toBe("partielle");
    sel = basculerPage(sel, ["401", "411"]);
    expect(etatPage(sel, ["401", "411"])).toBe("toutes");
    expect(selectionnables(sel, ["411", "601"])).toEqual(["411"]);
  });
});

describe("P123 > le CSV de la balance", () => {
  it("l'en-tête est celui du dépôt (séparateur « ; », tout entre guillemets)", () => {
    const csv = csvBalance(LIGNES);
    expect(csv.split("\n")[0]).toBe('"Compte";"Libellé";"Débit";"Crédit";"Solde débiteur";"Solde créditeur"');
  });

  it("une ligne par compte, dans l'ordre reçu", () => {
    const lignes = csvBalance(LIGNES).split("\n").slice(1);
    expect(lignes).toEqual([
      '"401";"Compte 401";"800000";"0";"800000";"0"',
      '"411";"Compte 411";"0";"2000000";"0";"2000000"',
      '"601";"Compte 601";"300000";"0";"300000";"0"',
    ]);
  });

  it("un libellé contenant un guillemet est échappé (le CSV reste lisible)", () => {
    const csv = csvBalance([{ ...L("401", 1, 0), label: 'Fournisseur "divers"' }]);
    expect(csv).toContain('"Fournisseur ""divers"""');
  });

  it("une liste vide reste un fichier lisible : l'en-tête seul", () => {
    expect(csvBalance([])).toBe('"Compte";"Libellé";"Débit";"Crédit";"Solde débiteur";"Solde créditeur"');
  });

  it("sur la démo, exporter la classe 4 produit une ligne par compte affiché", () => {
    const db = seedDatabase();
    const rows = trialBalance(db.entries, db.accounts);
    const classe4 = rows.filter((r) => r.code.startsWith("4"));
    expect(classe4.length).toBeGreaterThan(0);
    const csv = csvBalance(classe4);
    expect(csv.split("\n")).toHaveLength(classe4.length + 1);
    const resume = resumeSelectionBalance(new Set(classe4.map((r) => r.code)), rows, classe4.map((r) => r.code));
    expect(resume.affiches).toBe(classe4.length);
    expect(resume.debit).toBe(classe4.reduce((s, r) => s + r.debit, 0));
  });
});

describe("P123 > la balance passe par cette sélection (garde de source)", () => {
  const source = lire("src/pages/Accounting.tsx");

  it("la sélection vit dans la vue Balance et suit les lignes affichées", () => {
    expect(source).toContain("const codesAffiches = ordered.map((r) => r.code);");
    expect(source).toContain("const etatEntete = etatPage(sel, codesAffiches);");
    expect(source).toContain("const resumeSel = resumeSelectionBalance(sel, ordered, codesAffiches);");
  });

  it("les cases existent, avec un nom accessible, et l'en-tête est indéterminé entre deux", () => {
    expect(source).toContain('aria-label="Sélectionner tous les comptes affichés"');
    expect(source).toContain("aria-label={`Sélectionner le compte ${r.code}`}");
    expect(source).toContain('enteteSelRef.current.indeterminate = etatEntete === "partielle";');
    expect(source).toContain("setSel(basculerPage(sel, codesAffiches))");
    expect(source).toContain("setSel(basculer(sel, r.code))");
  });

  it("Échap efface la sélection, comme dans le journal", () => {
    expect(source).toContain('if (e.key === "Escape") setSel(new Set());');
  });

  it("le seul lot proposé est un export, et il n'emporte que les lignes affichées", () => {
    expect(source).toContain("const exporterSelection = () => {");
    expect(source).toContain("const lignes = ordered.filter((r) => sel.has(r.code));");
    expect(source).toContain("telechargerCsv(");
    expect(source).toContain("csvBalance(lignes)");
    expect(source).toContain("disabled={resumeSel.affiches === 0}");
    // Aucun bouton de validation/rejet dans la balance : elle ne se modifie pas.
    expect(source).toContain("Exporter la sélection");
  });

  it("la barre dit combien de comptes cochés sont hors de la vue", () => {
    expect(source).toContain("${resumeSel.affiches} affiché(s) seulement");
    expect(source).toContain("débit {fcfa(resumeSel.debit)} · crédit {fcfa(resumeSel.credit)}");
  });
});
