/**
 * P72 — Les en-têtes d'une balance : une seule détection.
 *
 * Les P69 à P71 avaient laissé trois fois la même limite écrite : la détection
 * de colonnes restait double. Mesuré — deux détecteurs, deux vocabulaires :
 * « Compte · Libellé · Montant » était lu par `balanceImport` et **ignoré** par
 * `balance6`, qui retombait sur une position supposée (SD 2, SC 3, SD N-1 4) ;
 * « Account · Name · Debit · Credit » passait d'un côté, pas de l'autre.
 */
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { detecterEntetesBalance, normalizeHeader } from "../balanceEntetes";
import { parseBalanceGrid, normalizeHeader as enteteImport } from "../balanceImport";
import { parseBalance6Grid, normalizeHeader as entete6 } from "../balance6";

const LIB = join(process.cwd(), "src/lib");
const lire = (f: string) => readFileSync(join(LIB, f), "utf8");

const grille = (entetes: string[], lignes: string[][]) => [entetes, ...lignes];

describe("P72 — une seule détection d'en-têtes", () => {
  it("reconnaît le même vocabulaire des deux côtés", () => {
    const cas: [string[], Partial<Record<string, number>>][] = [
      [["Compte", "Libellé", "Débit", "Crédit"], { code: 0, label: 1, mouvementDebitN: 2, mouvementCreditN: 3 }],
      [["Compte", "Libellé", "Montant"], { code: 0, label: 1, soldeSigneN: 2 }],
      [["Compte", "Libellé", "Balance"], { code: 0, label: 1, soldeSigneN: 2 }],
      [["Account", "Name", "Debit", "Credit"], { code: 0, label: 1, mouvementDebitN: 2, mouvementCreditN: 3 }],
      [["Compte", "Intitulé", "Solde Débit", "Solde Crédit"], { soldeDebitN: 2, soldeCreditN: 3 }],
      [["N° compte", "Intitulé", "SD", "SC"], { code: 0, soldeDebitN: 2, soldeCreditN: 3 }],
      [["Compte", "Libellé", "Débit N-1", "Crédit N-1"], { mouvementDebitN1: 2, mouvementCreditN1: 3 }],
    ];
    for (const [entetes, attendu] of cas) {
      const e = detecterEntetesBalance(entetes);
      expect(e, JSON.stringify(entetes)).not.toBeNull();
      for (const [cle, index] of Object.entries(attendu)) expect((e as never as Record<string, number>)[cle], `${entetes} · ${cle}`).toBe(index);
    }
  });

  it("la période n'est pas une nuance : N-1 n'est jamais lu comme N", () => {
    const e = detecterEntetesBalance(["Compte", "Libellé", "Débit N-1", "Crédit N-1"])!;
    expect(e.mouvementDebitN).toBe(-1);
    expect(e.mouvementCreditN).toBe(-1);
    // Le lecteur à deux exercices ne prétend pas avoir lu l'exercice courant.
    const rapport = parseBalance6Grid(grille(["Compte", "Libellé", "Débit N-1", "Crédit N-1"], [["4011", "Fournisseurs", "5000", ""]]) as string[][]);
    expect(rapport.mapping.debitN).toBe(-1);
    expect(rapport.n).toEqual([]);
    expect(rapport.ok).toBe(false);
  });

  it("« Montant » et les en-têtes anglais ne retombent plus sur une position supposée", () => {
    const montant = parseBalance6Grid(grille(["Compte", "Libellé", "Montant"], [
      ["4011", "Fournisseurs", "-5000"],
      ["4111", "Clients", "5000"],
    ]) as string[][]);
    expect(montant.layout).toBe("solde");
    expect(montant.n.map((r) => [r.debit, r.credit])).toEqual([[0, 5000], [5000, 0]]);

    const anglais = parseBalance6Grid(grille(["Account", "Name", "Debit", "Credit"], [
      ["4011", "Fournisseurs", "5000", ""],
      ["4111", "Clients", "", "5000"],
    ]) as string[][]);
    expect(anglais.layout).not.toBe("positionnel");
    expect(anglais.mapping).toMatchObject({ code: 0, label: 1, debitN: 2, creditN: 3 });
    expect(anglais.n).toHaveLength(2);
  });

  it("la colonne N-1 signée est lue comme N-1, pas jetée", () => {
    const r = parseBalance6Grid(grille(["Compte", "Intitulé", "Montant", "Montant N-1"], [
      ["4011", "Fournisseurs", "-5000", "-4000"],
      ["4111", "Clients", "5000", "4000"],
    ]) as string[][]);
    expect(r.mapping.soldeN).toBe(2);
    expect(r.mapping.soldeN1).toBe(3);
    expect(r.n1.filter((x) => x.debit !== 0 || x.credit !== 0)).toHaveLength(2);
  });

  it("les deux lecteurs lisent la même grille avec les mêmes totaux N", () => {
    const g = grille(["Compte", "Libellé", "Montant"], [
      ["4011", "Fournisseurs", "-5000"],
      ["4111", "Clients", "5000"],
    ]);
    const a = parseBalanceGrid(g);
    const b = parseBalance6Grid(g as string[][]);
    expect(a.ok).toBe(true);
    expect(a.totals).toEqual({ debit: 5000, credit: 5000, ecart: 0 });
    expect(b.totals.debitN).toBe(5000);
    expect(b.totals.creditN).toBe(5000);
    expect(b.totals.ecartN).toBe(0);
  });

  it("le source ne contient plus qu'une seule détection", () => {
    const fichiers = readdirSync(LIB).filter((f) => f.endsWith(".ts"));
    const vocabulaires = fichiers.filter((f) => lire(f).includes("numerocompte"));
    expect(vocabulaires).toEqual(["balanceEntetes.ts"]);
    // Les deux lecteurs et la normalisation pointent sur la même implémentation.
    expect(entete6).toBe(normalizeHeader);
    expect(enteteImport).toBe(normalizeHeader);
  });
});
