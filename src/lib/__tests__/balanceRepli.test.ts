/**
 * P90 — Le repli positionnel ne devine pas le côté.
 *
 * Sans en-tête, `balance6` supposait **toujours** six colonnes. Mesuré sur la
 * base `c74ae8f`, une balance « Compte · Libellé · Solde signé » (trois
 * colonnes) voyait son signe jeté (`Math.abs`) : `4011 Fournisseurs -774 000`
 * sortait à **774 000 au débit**. Et une balance « Compte · Libellé · Débit ·
 * Crédit » (quatre colonnes, sans en-tête) ne rendait **aucune ligne** à
 * l'import, parce que ses montants entiers (`5 000`) ressemblent à des codes de
 * compte : la classification « nombre » les ratait.
 *
 * Deux lecteurs, deux erreurs opposées sur des fichiers voisins — et rien ne le
 * disait. Ici : le repli lit la **forme** du fichier, garde le signe, et refuse
 * ce qu'il ne peut pas deviner.
 */
import { describe, expect, it } from "vitest";
import { parseBalance6Grid } from "../balance6";
import { parseBalanceGrid } from "../balanceImport";

const SIGNEE_3 = [
  ["4111", "Clients", "520000"],
  ["4011", "Fournisseurs", "-774000"],
];

const POSITIVE_3 = [
  ["4111", "Clients", "5000"],
  ["4011", "Fournisseurs", "2000"],
];

const D_C_4 = [
  ["4111", "Clients", "5000", ""],
  ["4011", "Fournisseurs", "", "2000"],
];

const DEUX_6 = [
  ["4111", "Clients", "5000", "0", "4000", "0"],
  ["4011", "Fournisseurs", "0", "2000", "0", "1500"],
];

describe("P90 — le signe d'un solde décide du côté", () => {
  it("trois colonnes : un crédit reste un crédit", () => {
    const r = parseBalance6Grid(SIGNEE_3);
    expect(r.ok).toBe(true);
    expect(r.layout).toBe("solde");
    expect(r.n.find((x) => x.code === "4111")).toMatchObject({ debit: 520_000, credit: 0 });
    expect(r.n.find((x) => x.code === "4011")).toMatchObject({ debit: 0, credit: 774_000 });
    expect(r.warnings.join(" ")).toContain("Solde signé");
  });

  it("l'import lit la même chose que le lecteur 6 colonnes", () => {
    const r6 = parseBalance6Grid(SIGNEE_3);
    const ri = parseBalanceGrid(SIGNEE_3);
    expect(ri.ok).toBe(true);
    expect(ri.totals.debit).toBe(r6.totals.debitN);
    expect(ri.totals.credit).toBe(r6.totals.creditN);
    expect(ri.rows.find((x) => x.code === "4011")).toMatchObject({ debit: 0, credit: 774_000 });
  });

  it("trois colonnes sans aucun négatif : le sens est supposé, et dit", () => {
    const r6 = parseBalance6Grid(POSITIVE_3);
    const ri = parseBalanceGrid(POSITIVE_3);
    expect(r6.ok).toBe(true);
    expect(r6.totals.debitN).toBe(7_000);
    // Avant la P90, l'import refusait ce fichier (« aucun compte exploitable »).
    expect(ri.ok).toBe(true);
    expect(ri.totals.debit).toBe(r6.totals.debitN);
    expect(ri.warnings.join(" ")).toContain("Solde signé");
  });
});

describe("P90 — quatre colonnes sans en-tête ne rendent plus zéro ligne", () => {
  it("débit puis crédit, comme le suppose le lecteur 6 colonnes", () => {
    const ri = parseBalanceGrid(D_C_4);
    const r6 = parseBalance6Grid(D_C_4);
    expect(ri.ok).toBe(true);
    expect(ri.rows).toEqual([
      { code: "4111", label: "Clients", debit: 5000, credit: 0 },
      { code: "4011", label: "Fournisseurs", debit: 0, credit: 2000 },
    ]);
    expect(ri.totals.debit).toBe(r6.totals.debitN);
    expect(ri.totals.credit).toBe(r6.totals.creditN);
    expect(ri.signals.join(" ")).toContain("codes de compte");
  });
});

describe("P90 — ce qui ne peut pas être deviné est refusé", () => {
  it("deux colonnes de montants : solde signé, lu des deux côtés", () => {
    const grille = [["4111", "5000"], ["4011", "-2000"]];
    const r6 = parseBalance6Grid(grille);
    const ri = parseBalanceGrid(grille);
    expect(r6.ok).toBe(true);
    expect(ri.ok).toBe(true);
    expect(r6.n.find((x) => x.code === "4011")).toMatchObject({ debit: 0, credit: 2000 });
    expect(ri.rows.find((x) => x.code === "4011")).toMatchObject({ debit: 0, credit: 2000 });
    expect(r6.warnings.join(" ")).toContain("Compte · Solde signé");
  });

  it("deux colonnes sans montant : refus explicite, avec la forme attendue", () => {
    const grille = [["4111", "Clients"], ["4011", "Fournisseurs"]];
    const r6 = parseBalance6Grid(grille);
    const ri = parseBalanceGrid(grille);
    expect(r6.ok).toBe(false);
    expect(ri.ok).toBe(false);
    expect(r6.errors.join(" ")).toContain("moins de quatre colonnes");
  });

  it("une colonne de texte : refus, pas une balance vide", () => {
    const grille = [["Bonjour"], ["Merci"]];
    expect(parseBalance6Grid(grille).ok).toBe(false);
    expect(parseBalanceGrid(grille).ok).toBe(false);
  });

  it("au-delà de six colonnes, l'excédent est nommé", () => {
    const sept = [
      ["4111", "Clients", "5000", "0", "4000", "0", "900"],
      ["4011", "Fournisseurs", "0", "2000", "0", "1500", "0"],
    ];
    const r = parseBalance6Grid(sept);
    expect(r.ok).toBe(true);
    expect(r.warnings.join(" ")).toContain("au-delà de la 6e");
  });
});

describe("P90 — les deux lecteurs s'accordent sur les fichiers sans en-tête", () => {
  it("mêmes totaux, ou même refus", () => {
    const grilles: [string, string[][]][] = [
      ["soldes signés 3", SIGNEE_3],
      ["positifs 3", POSITIVE_3],
      ["débit/crédit 4", D_C_4],
      ["soldes 6", DEUX_6],
      ["deux colonnes", [["4111", "5000"]] as unknown as string[][]],
    ];
    for (const [nom, grille] of grilles) {
      const r6 = parseBalance6Grid(grille);
      const ri = parseBalanceGrid(grille);
      expect(ri.ok, `${nom} : les deux lecteurs doivent s'accorder sur la lecture`).toBe(r6.ok);
      if (r6.ok) {
        expect([nom, ri.totals.debit, ri.totals.credit]).toEqual([nom, r6.totals.debitN, r6.totals.creditN]);
      }
    }
  });

  it("le repli à six colonnes reste annoncé, jamais silencieux", () => {
    const r = parseBalance6Grid(DEUX_6);
    expect(r.layout).toBe("positionnel");
    expect(r.warnings[0]).toContain("disposition supposée");
  });
});
