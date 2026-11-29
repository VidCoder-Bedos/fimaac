/**
 * P69 — Une balance, deux lecteurs, **un seul jugement sur un montant**.
 *
 * `balanceImport` et `balance6` restent deux entrées (balance N seule, balance
 * N et N-1) mais ne doivent plus être deux règles : deux `parseAmount` avaient
 * divergé jusqu'à refuser un fichier que l'autre lisait, et jusqu'à perdre
 * 12 333 FCFA par ligne. Ces tests tiennent les deux bouts : le comportement
 * (même franc), et le source (aucune seconde implémentation ne peut revenir).
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseBalanceGrid, parseAmount as montantNoyau, normalizeHeader as enteteNoyau } from "../balanceImport";
import { parseBalance6Grid, parseAmount as montant6, normalizeHeader as entete6 } from "../balance6";

const lire = (f: string) => readFileSync(join(process.cwd(), "src/lib", f), "utf8");

describe("P69 — un seul jugement sur un montant", () => {
  it("les deux lecteurs donnent le même franc, ou refusent tous les deux", () => {
    const cas = [
      "500 000 D", "500,00 C", "3 000 Cr", "12 000 USD", "12,345", "1.234.567",
      "(12 000)", "2 500-", "1 234 567,89", "0,00", "1 000 000 FCFA", "12.500",
    ];
    const desaccords: string[] = [];
    for (const c of cas) {
      const noyau = montantNoyau(c);
      const six = montant6(c);
      const attendu = noyau === null ? null : Math.round(noyau);
      const obtenu = six.ok ? six.value : null;
      if (attendu !== obtenu) desaccords.push(`${JSON.stringify(c)} : noyau ${attendu} / balance6 ${obtenu}`);
    }
    expect(desaccords).toEqual([]);
  });

  it("le suffixe de sens D/C est lu des deux côtés, la monnaie reste intacte", () => {
    expect(montantNoyau("500 000 D")).toBe(500000);
    expect(montantNoyau("500,00 C")).toBe(500);
    expect(montantNoyau("3 000 Cr")).toBe(3000);
    // Le D final de « USD » n'est pas un débit : la monnaie part avant le suffixe.
    expect(montantNoyau("12 000 USD")).toBe(12000);
    expect(montant6("500 000 D")).toEqual({ value: 500000, ok: true });
  });

  it("une virgule suivie de trois chiffres est un séparateur de milliers (12,345 = 12 345)", () => {
    expect(montantNoyau("12,345")).toBe(12345);
    expect(montant6("12,345")).toEqual({ value: 12345, ok: true });
    // …mais un centime explicite n'est pas arrondi au hasard côté noyau.
    expect(montantNoyau("12 345,67")).toBeCloseTo(12345.67, 2);
    expect(montant6("12 345,67").value).toBe(12346);
  });

  it("les contrats d'appel restent distincts, et le disent", () => {
    // Cellule vide : « pas de montant » côté noyau, « zéro sans erreur » côté balance6.
    expect(montantNoyau("")).toBeNull();
    expect(montant6("")).toEqual({ value: 0, ok: true });
    expect(montantNoyau("n/a")).toBeNull();
    expect(montant6("n/a")).toEqual({ value: 0, ok: false });
  });

  it("la même grille lue par les deux lecteurs donne les mêmes comptes et les mêmes totaux N", () => {
    const grilles: string[][][] = [
      [
        ["Compte", "Libellé", "Débit", "Crédit"],
        ["4011", "Fournisseurs", "500 000 D", ""],
        ["4111", "Clients", "", "500 000 C"],
        ["571", "Caisse", "12,345", ""],
        ["401", "Fournisseurs 401", "", "12,345"],
      ],
      [
        ["Compte", "Libellé", "Solde débiteur N", "Solde créditeur N", "Solde débiteur N-1", "Solde créditeur N-1"],
        ["4011", "Fournisseurs", "", "1 200 000", "", "900 000"],
        ["4111", "Clients", "1 200 000", "", "900 000", ""],
      ],
    ];
    for (const grille of grilles) {
      const a = parseBalanceGrid(grille);
      const b = parseBalance6Grid(grille);
      expect(a.ok).toBe(true);
      expect(b.ok).toBe(true);
      expect(a.rows.map((r) => r.code)).toEqual(b.n.map((r) => r.code));
      expect(a.totals.debit).toBe(b.totals.debitN);
      expect(a.totals.credit).toBe(b.totals.creditN);
      expect(a.totals.ecart).toBe(0);
    }
  });

  it("le fichier qui portait ses montants D/C n'est plus refusé", () => {
    // Avant P69 : ok:false, 0 ligne — l'écran annonçait « aucun compte exploitable ».
    const rapport = parseBalanceGrid([
      ["Compte", "Libellé", "Débit", "Crédit"],
      ["4011", "Fournisseurs", "500 000 D", ""],
      ["4111", "Clients", "", "500 000 C"],
    ]);
    expect(rapport.ok).toBe(true);
    expect(rapport.rows).toHaveLength(2);
    expect(rapport.totals).toEqual({ debit: 500000, credit: 500000, ecart: 0 });
  });

  it("le source ne contient plus qu'une seule implémentation", () => {
    const six = lire("balance6.ts");
    // Une règle recopiée se repère à ses gestes : normaliser en NFD, choisir
    // le séparateur décimal, retirer les monnaies.
    expect(six).not.toContain('normalize("NFD")');
    expect(six).not.toContain('lastIndexOf(",")');
    expect(six).not.toContain("fcfa|xof|xaf");
    expect(six).toContain('from "./balanceImport"');
    // L'identité est vérifiée par référence, pas par ressemblance.
    expect(entete6).toBe(enteteNoyau);
  });
});
