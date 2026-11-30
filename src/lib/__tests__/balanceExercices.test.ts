/**
 * P89 — Un exercice N-2 n'est pas l'exercice courant.
 *
 * La P72 avait réuni la lecture des en-têtes de balance avec une période par
 * colonne (N, N-1). N-2 restait un trou, et il n'était pas muet : mesuré sur la
 * base `de7ea8c`, une balance à trois exercices faisait de la colonne N-2 les
 * **mouvements de l'exercice courant** (`mouvementDebitN = 6`) et l'import
 * affichait `4111` à **300 au crédit** au lieu de **1 000 au débit**.
 *
 * Deux causes, corrigées ici : la période inconnue valait N, et une colonne
 * reconnue mais dont le créneau était pris retombait dans la catégorie suivante
 * (solde → mouvement).
 */
import { describe, expect, it } from "vitest";
import { detecterEntetesBalance } from "../balanceEntetes";
import { parseBalanceGrid } from "../balanceImport";
import { parseBalance6Grid } from "../balance6";

const TROIS = [
  ["Compte", "Libellé", "Solde débiteur N", "Solde créditeur N", "Solde débiteur N-1", "Solde créditeur N-1", "Solde débiteur N-2", "Solde créditeur N-2"],
  ["4111", "Clients", "1000", "", "", "500", "", "300"],
];

const N2_SEUL = [
  ["Compte", "Libellé", "Solde débiteur N-2", "Solde créditeur N-2"],
  ["4111", "Clients", "1000", ""],
];

describe("P89 — la période se lit avant la catégorie", () => {
  it("N-2 n'occupe ni le créneau de N, ni celui de N-1, ni les mouvements", () => {
    const e = detecterEntetesBalance(TROIS[0])!;
    expect(e.soldeDebitN).toBe(2);
    expect(e.soldeCreditN).toBe(3);
    expect(e.soldeDebitN1).toBe(4);
    expect(e.soldeCreditN1).toBe(5);
    // Le défaut d'origine : les colonnes N-2 devenaient les mouvements de N.
    expect(e.mouvementDebitN).toBe(-1);
    expect(e.mouvementCreditN).toBe(-1);
    expect(e.ignorees).toEqual([6, 7]);
    // Une colonne écartée reste comptée : l'en-tête est bien un en-tête.
    expect(e.montants).toBe(6);
  });

  it("un créneau déjà pris ne glisse plus vers la catégorie suivante", () => {
    const e = detecterEntetesBalance(["Compte", "Libellé", "Solde débiteur N", "Solde créditeur N", "Solde débiteur N", "Solde créditeur N"])!;
    expect(e.soldeDebitN).toBe(2);
    expect(e.soldeCreditN).toBe(3);
    expect(e.mouvementDebitN).toBe(-1);
    expect(e.mouvementCreditN).toBe(-1);
  });

  it("N-3 et au-delà sont nommées pour être écartées", () => {
    const e = detecterEntetesBalance(["Compte", "Libellé", "Débit N", "Crédit N", "Débit N-3", "Crédit N-3"])!;
    expect(e.mouvementDebitN).toBe(2);
    expect(e.mouvementCreditN).toBe(3);
    expect(e.ignorees).toEqual([4, 5]);
  });
});

describe("P89 — l'import lit le bon exercice et le dit", () => {
  it("lit 1 000 au débit sur N, pas 300 au crédit sur N-2", () => {
    const r = parseBalanceGrid(TROIS);
    expect(r.ok).toBe(true);
    expect(r.mapping.debit).toBe(2);
    expect(r.mapping.credit).toBe(3);
    expect(r.rows).toEqual([{ code: "4111", label: "Clients", debit: 1000, credit: 0 }]);
  });

  it("nomme les colonnes écartées", () => {
    const r = parseBalanceGrid(TROIS);
    const message = r.warnings.find((w) => w.includes("exercice antérieur"));
    expect(message).toBeDefined();
    expect(message).toContain("Solde débiteur N-2");
    expect(message).toContain("Solde créditeur N-2");
    expect(message).toContain("n'est pas l'exercice courant");
  });

  it("refuse un fichier qui ne contient que N-2, au lieu de le lire de travers", () => {
    const r = parseBalanceGrid(N2_SEUL);
    expect(r.ok).toBe(false);
    expect(r.rows).toEqual([]);
    expect(r.errors.join(" ")).toContain("Aucune colonne de l'exercice courant");
    expect(r.warnings.join(" ")).toContain("exercice antérieur");
  });
});

describe("P89 — balance 6 colonnes : N et N-1 lus, N-2 nommée", () => {
  it("sépare les trois exercices", () => {
    const r = parseBalance6Grid(TROIS);
    expect(r.ok).toBe(true);
    expect(r.n).toEqual([{ code: "4111", label: "Clients", debit: 1000, credit: 0 }]);
    expect(r.n1).toEqual([{ code: "4111", label: "Clients", debit: 0, credit: 500 }]);
  });

  it("dit ce qu'elle a écarté, et refuse un fichier sans exercice courant", () => {
    expect(parseBalance6Grid(TROIS).warnings.join(" ")).toContain("exercice antérieur");
    const seul = parseBalance6Grid(N2_SEUL);
    expect(seul.ok).toBe(false);
    expect(seul.errors.join(" ")).toContain("Aucune colonne de l'exercice courant");
  });
});

describe("P89 — aucune régression sur les balances saines", () => {
  it("une balance d'un seul exercice ne parle pas d'exercice antérieur", () => {
    const sain = [["Compte", "Libellé", "Solde débiteur", "Solde créditeur"], ["4111", "Clients", "1000", "1000"]];
    expect(parseBalanceGrid(sain).warnings.some((w) => w.includes("exercice antérieur"))).toBe(false);
    expect(parseBalance6Grid(sain).warnings.some((w) => w.includes("exercice antérieur"))).toBe(false);
  });

  it("une balance N + N-1 reste lue comme avant", () => {
    const deux = [
      ["Compte", "Libellé", "Solde débiteur N", "Solde créditeur N", "Solde débiteur N-1", "Solde créditeur N-1"],
      ["4011", "Fournisseurs", "", "2000", "1500", ""],
    ];
    const r = parseBalance6Grid(deux);
    expect(r.n).toEqual([{ code: "4011", label: "Fournisseurs", debit: 0, credit: 2000 }]);
    expect(r.n1).toEqual([{ code: "4011", label: "Fournisseurs", debit: 1500, credit: 0 }]);
    expect(r.warnings.some((w) => w.includes("exercice antérieur"))).toBe(false);
  });
});
