import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  csvGrandLivre,
  mouvementsDuCompte,
  soldeGrandLivre,
  type MouvementGrandLivre,
} from "../grandLivreOrdre";
import { csvGrandLivreCoches } from "../selectionGrandLivre";
import { seedDatabase } from "../seed";

const lire = (p: string) => readFileSync(p, "utf8");

/** Un mouvement posé à la main : ce que l'export reçoit, débarrassé du calcul. */
const mouvement = (p: Partial<MouvementGrandLivre> & { id: string; solde: number }): MouvementGrandLivre => ({
  entryId: p.entryId ?? "e1",
  date: p.date ?? "2026-02-01",
  numero: p.numero ?? "1",
  label: p.label ?? "Mouvement",
  debit: p.debit ?? 0,
  credit: p.credit ?? 0,
  lettre: p.lettre ?? null,
  lettrePartielle: p.lettrePartielle ?? null,
  ...p,
});

const cellules = (csv: string, i: number) => csv.split("\n")[i].split(";");

describe("P161 — un relevé dit d'où il part et ce qu'il totalise", () => {
  const RELEVE = [
    mouvement({ id: "m1", numero: "1", label: "Reprise de solde", solde: 1_200_000 }),
    mouvement({ id: "m2", numero: "2", label: "Vente", debit: 400_000, solde: 1_600_000 }),
    mouvement({ id: "m3", numero: "3", label: "Règlement", credit: 250_000, solde: 1_350_000 }),
  ];
  const csv = csvGrandLivre(RELEVE);

  it("la première ligne de données est le solde d'ouverture, pas un montant inventé", () => {
    // Le premier mouvement porte déjà 1 200 000 sans débit ni crédit : le compte
    // ne partait donc pas de zéro, et le fichier doit le dire.
    expect(cellules(csv, 1).slice(0, 8)).toEqual(['""', '""', '"Solde d\'ouverture"', '""', '""', '""', '"1200000"', '"D"']);
  });

  it("l'ouverture plus le premier mouvement redonne le solde du premier mouvement", () => {
    const ouverture = Number(cellules(csv, 1)[6].replace(/"/g, ""));
    const premier = RELEVE[0];
    expect(ouverture + premier.debit - premier.credit).toBe(premier.solde);
  });

  it("les totaux ferment le relevé : débit, crédit, solde final, sens", () => {
    const totaux = cellules(csv, csv.split("\n").length - 1);
    expect(totaux[2]).toBe('"Totaux (3 mouvements)"');
    expect(Number(totaux[3].replace(/"/g, ""))).toBe(400_000);
    expect(Number(totaux[4].replace(/"/g, ""))).toBe(250_000);
    expect(Number(totaux[6].replace(/"/g, ""))).toBe(soldeGrandLivre(RELEVE));
    expect(totaux[7]).toBe('"D"');
  });

  it("un solde créditeur de fin s'écrit « C », et un solde nul « — »", () => {
    const crediteur = [mouvement({ id: "c1", credit: 90_000, solde: -90_000 })];
    const finCrediteur = csvGrandLivre(crediteur).split("\n").at(-1)!.split(";");
    expect(finCrediteur[7]).toBe('"C"');
    const nul = [mouvement({ id: "n1", debit: 50, credit: 50, solde: 0 })];
    expect(csvGrandLivre(nul).split("\n").at(-1)!.split(";")[7]).toBe('"—"');
  });

  it("un seul mouvement ne s'annonce pas « 1 mouvements »", () => {
    expect(csvGrandLivre([mouvement({ id: "u1", debit: 10, solde: 10 })])).toContain('"Totaux (1 mouvement)"');
  });

  it("un export vide reste l'en-tête seul : pas d'ouverture, pas de totaux", () => {
    const lignes = csvGrandLivre([]).split("\n");
    expect(lignes).toHaveLength(1);
    expect(csvGrandLivre([])).not.toContain("ouverture");
  });

  it("la sélection cochée n'emporte toujours ni solde ni totaux (P146 intacte)", () => {
    // Une sélection n'est pas un relevé : elle ne connaît pas le solde du compte.
    const coches = csvGrandLivreCoches([
      { id: "l1", entryId: "e1", date: "2026-01-15", numero: "VTE-0001", label: "Vente", debit: 100, credit: 0 },
    ]);
    expect(coches).not.toContain("Solde d'ouverture");
    expect(coches).not.toContain("Totaux");
    expect(coches.split("\n")[0]).not.toContain("Solde");
  });

  it("le dossier de démonstration s'exporte avec son ouverture et ses totaux", () => {
    const db = seedDatabase();
    const entrees = db.entries.filter((e) => e.companyId === db.companies[0].id);
    const client = csvGrandLivre(mouvementsDuCompte(entrees, "4111"));
    expect(client).toContain('"Solde d\'ouverture"');
    expect(client).toContain("Totaux (");
    // L'ouverture du compte client ne peut pas être un solde de vente déjà comptée.
    const ouverture = Number(client.split("\n")[1].split(";")[6].replace(/"/g, ""));
    expect(Math.abs(ouverture)).toBeLessThan(soldeGrandLivre(mouvementsDuCompte(entrees, "4111")));
  });

  it("l'écran exporte bien le relevé branché (garde de source)", () => {
    const page = lire("src/pages/Accounting.tsx");
    expect(page).toContain("csvGrandLivre(lines)");
    // L'écran dit ce que le fichier contient : un export muet se découvre trop tard.
    expect(page).toContain("l'export porte le solde d'ouverture et les totaux");
    expect(page).toContain("avec le solde d'ouverture et les totaux");
  });
});
