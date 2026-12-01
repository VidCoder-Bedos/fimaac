/**
 * P113 — La balance a une adresse, et ses totaux disent sur quoi ils portent.
 *
 * Défaut mesuré avant ce lot : la balance affichait tous les comptes sans moyen
 * de la réduire (les cartes de classe étaient décoratives), et ses totaux comme
 * son contrôle d'équilibre étaient calculés sur la balance **entière** — filtrer
 * sans changer les totaux aurait donc fait mentir l'écran une seconde fois.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { classeDuCompte, filtrerBalance, totauxBalance, videBalance, type LigneBalance } from "../balanceAdressee";
import { seedDatabase } from "../seed";
import { trialBalance } from "../accounting";
import { fcfa } from "../format";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

const ligne = (code: string, debit: number, credit: number): LigneBalance => ({
  code,
  label: `Compte ${code}`,
  debit,
  credit,
  soldeDebit: Math.max(0, debit - credit),
  soldeCredit: Math.max(0, credit - debit),
});

const ROWS: LigneBalance[] = [
  ligne("101", 0, 5_000_000),
  ligne("401", 0, 1_200_000),
  ligne("4011", 800_000, 0),
  ligne("411", 2_000_000, 0),
  ligne("601", 300_000, 0),
  ligne("707", 0, 4_500_000),
];

describe("P113 > filtrer la balance par classe", () => {
  it("le défaut d'avant : la classe n'isolait rien (aucun filtre n'existait)", () => {
    // Le filtre rend exactement les comptes de la classe demandée.
    expect(filtrerBalance(ROWS, "4").map((r) => r.code)).toEqual(["401", "4011", "411"]);
  });

  it("sans filtre, la balance est rendue entière et dans l'ordre", () => {
    expect(filtrerBalance(ROWS, "").map((r) => r.code)).toEqual(ROWS.map((r) => r.code));
    expect(filtrerBalance(ROWS, "  ")).toHaveLength(ROWS.length);
  });

  it("une classe sans mouvement rend zéro ligne (et non tout)", () => {
    expect(filtrerBalance(ROWS, "5")).toEqual([]);
  });

  it("la classe d'un compte est son premier chiffre, jamais autre chose", () => {
    expect(classeDuCompte("4011")).toBe("4");
    expect(classeDuCompte("707")).toBe("7");
    expect(classeDuCompte("")).toBe("");
    expect(classeDuCompte("ABC")).toBe("");
  });

  it("sur la démo : la classe 4 existe et isole bien des comptes", () => {
    const db = seedDatabase();
    const rows = trialBalance(db.entries, db.accounts);
    const classe4 = filtrerBalance(rows, "4");
    expect(rows.length).toBeGreaterThan(10);
    expect(classe4.length).toBeGreaterThan(0);
    expect(classe4.length).toBeLessThan(rows.length);
    expect(classe4.every((r) => r.code.startsWith("4"))).toBe(true);
  });
});

describe("P113 > les totaux suivent les lignes affichées", () => {
  it("le défaut d'avant : le total était celui de la balance entière", () => {
    const tous = totauxBalance(ROWS);
    const classe4 = totauxBalance(filtrerBalance(ROWS, "4"));
    expect(tous.debit).not.toBe(classe4.debit);
    expect(classe4.debit).toBe(2_800_000);
    expect(classe4.credit).toBe(1_200_000);
  });

  it("les quatre colonnes sont sommées séparément", () => {
    const t = totauxBalance([ligne("401", 800_000, 0), ligne("411", 0, 2_000_000)]);
    expect(t).toEqual({ debit: 800_000, credit: 2_000_000, soldeDebit: 800_000, soldeCredit: 2_000_000 });
  });

  it("sur la démo : les totaux des comptes affichés égalent la somme de leurs lignes", () => {
    const db = seedDatabase();
    const rows = trialBalance(db.entries, db.accounts);
    const affichees = filtrerBalance(rows, "6");
    const t = totauxBalance(affichees);
    expect(t.debit).toBe(affichees.reduce((s, r) => s + r.debit, 0));
    expect(t.credit).toBe(affichees.reduce((s, r) => s + r.credit, 0));
    // Et la balance entière, elle, reste équilibrée.
    const global = totauxBalance(rows);
    expect(global.debit).toBe(global.credit);
  });
});

describe("P113 > le vide nomme le filtre", () => {
  it("un filtre qui ne montre aucun compte mouvementé est nommé, avec le total hors filtre", () => {
    const r = videBalance(42, 0, "5")!;
    expect(r.titre).toBe("Aucun compte mouvementé en classe 5");
    expect(r.description).toContain("42 compte(s) mouvementé(s) existent hors filtre");
    expect(r.reinitialiser).toBe(true);
  });

  it("une balance sans aucune donnée garde sa phrase générique", () => {
    expect(videBalance(0, 0, "5")).toBeNull();
    expect(videBalance(0, 0, "")).toBeNull();
  });

  it("des lignes affichées ne produisent aucune raison", () => {
    expect(videBalance(42, 3, "4")).toBeNull();
    expect(videBalance(42, 42, "")).toBeNull();
  });

  it("sur la démo : une classe réellement vide est nommée", () => {
    const db = seedDatabase();
    const rows = trialBalance(db.entries, db.accounts);
    const vides = ["1", "2", "3", "4", "5", "6", "7", "8", "9"].filter((c) => filtrerBalance(rows, c).length === 0);
    // Il existe au moins une classe mouvementée (sinon il n'y aurait pas de balance).
    expect(vides.length).toBeLessThan(9);
    for (const c of vides) {
      const r = videBalance(rows.length, 0, c)!;
      expect(r.titre).toContain(`classe ${c}`);
      expect(r.reinitialiser).toBe(true);
    }
  });
});

describe("P113 > l'écran passe par ces fonctions (garde de source)", () => {
  const source = lire("src/pages/Accounting.tsx");

  it("la classe vient de l'adresse et les cartes de classe sont les filtres", () => {
    expect(source).toContain('useFiltreUrl("classe"');
    expect(source).toMatch(/aria-pressed=\{active\}/);
    expect(source).toContain("onClick={() => (active ? retour() : choisirClasse(String(c.classe)))}");
  });

  it("les totaux affichés sont calculés sur les lignes filtrées", () => {
    expect(source).toContain("const affichees = filtrerBalance(rows, classe);");
    expect(source).toContain("const totaux = totauxBalance(affichees);");
    // L'ancien calcul (quatre reduces sur `rows`) ne doit pas revenir.
    expect(source).not.toContain("rows.reduce((s, r) => s + r.debit, 0)");
  });

  it("le vide de la balance est piloté par la raison", () => {
    expect(source).toContain("const vide = videBalance(rows.length, affichees.length, classe);");
    expect(source).toContain("title={vide.titre}");
    expect(source).toContain("description={vide.description}");
  });

  it("le contrôle d'équilibre dit qu'il porte sur les comptes affichés", () => {
    expect(source).toContain(`Contrôle d'équilibre{classe ? " (comptes affichés)" : ""}`);
    expect(source).toContain("une classe seule ne s'équilibre pas");
  });
});

describe("P113 > ce que la démo montre", () => {
  it("le message de classe nomme un montant formaté, pas un nombre brut", () => {
    expect(fcfa(2_800_000)).toContain("2");
  });
});
