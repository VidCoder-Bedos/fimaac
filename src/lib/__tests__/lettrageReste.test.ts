import { describe, expect, it } from "vitest";
import { phraseResteDuCode, resteDuCode } from "../lettrageReste";

/**
 * P191 — un code partiel dit ce qui reste ouvert.
 *
 * L'écran affichait « partiel 40000 » : le montant **lettré**, sans le total des
 * lignes ni le reste — deux lectures pour un seul badge. Les trois nombres sont
 * ici, lus au même endroit, et une phrase les dit.
 */
describe("P191 — les trois nombres d'un code de lettrage", () => {
  it("un code entièrement lettré n'a rien de partiel à dire", () => {
    const r = resteDuCode([{ debit: 100_000, letter: "A" }]);
    expect(r).toEqual({ lettre: 100_000, total: 100_000, reste: 0, partiel: false, lignes: 1 });
    expect(phraseResteDuCode(r)).toBeNull();
  });

  it("60 000 lettrés sur 100 000 : il reste 40 000 ouverts, et la phrase le dit", () => {
    const r = resteDuCode([{ debit: 100_000, letter: "A", letteredAmount: 60_000 }]);
    expect(r).toMatchObject({ lettre: 60_000, total: 100_000, reste: 40_000, partiel: true });
    expect(phraseResteDuCode(r)).toBe("partiel : 60000 FCFA lettrés sur 100000 · 40000 encore ouverts");
  });

  it("le badge ne peut plus se lire à l'envers : lettré, total et reste sont trois nombres distincts", () => {
    const r = resteDuCode([{ credit: 100_000, letter: "B", letteredAmount: 60_000 }]);
    // L'ancien badge affichait 60 000 sous le mot « partiel » : on ne savait pas
    // si c'était la part lettrée ou la part restante.
    expect(r.lettre).not.toBe(r.reste);
    expect(r.lettre + r.reste).toBe(r.total);
  });

  it("un code de plusieurs lignes additionne ce que chacune porte", () => {
    const r = resteDuCode([
      { debit: 100_000, letter: "C", letteredAmount: 60_000 },
      { credit: 40_000, letter: "C" },
      { debit: 10_000, letter: "C", letteredAmount: 5_000 },
    ]);
    expect(r).toMatchObject({ lettre: 60_000 + 40_000 + 5_000, total: 150_000, reste: 45_000, lignes: 3, partiel: true });
  });

  it("une ligne lettrée en entier sans montant déclaré compte pour son total", () => {
    const r = resteDuCode([{ debit: 75_000, letter: "D" }, { credit: 75_000, letter: "D" }]);
    expect(r).toMatchObject({ lettre: 150_000, reste: 0, partiel: false });
  });

  it("un montant déclaré égal au total n'est pas une part : la ligne est entière", () => {
    const r = resteDuCode([{ debit: 50_000, letter: "E", letteredAmount: 50_000 }]);
    expect(r).toMatchObject({ lettre: 50_000, reste: 0, partiel: false });
  });

  it("un code sans lettrage n'est pas « partiel » : il ne porte rien", () => {
    const r = resteDuCode([{ debit: 30_000, letter: null }, { credit: 30_000 }]);
    expect(r).toMatchObject({ lettre: 0, total: 60_000, reste: 60_000, partiel: false });
    expect(phraseResteDuCode(r)).toBeNull();
  });

  it("des lignes sans montant ne pesent rien", () => {
    const r = resteDuCode([{ letter: "F" }, { debit: 0, credit: 0, letter: "F" }]);
    expect(r).toMatchObject({ lettre: 0, total: 0, reste: 0, partiel: false });
  });

  it("un code vide n'a pas de reste négatif", () => {
    const r = resteDuCode([]);
    expect(r).toEqual({ lettre: 0, total: 0, reste: 0, partiel: false, lignes: 0 });
  });

  it("le reste ne devient jamais négatif, même si un montant déclaré dépasse la ligne", () => {
    const r = resteDuCode([{ debit: 20_000, letter: "G", letteredAmount: 50_000 }]);
    // `montantLettre` borne au total : 20 000 lettrés, 0 ouvert.
    expect(r).toMatchObject({ lettre: 20_000, total: 20_000, reste: 0, partiel: false });
    expect(r.reste).toBeGreaterThanOrEqual(0);
  });

  it("arrondit les montants non entiers : le badge ne montre pas de centimes", () => {
    const r = resteDuCode([{ debit: 1_000.4, letter: "H", letteredAmount: 600.5 }]);
    expect(Number.isInteger(r.lettre)).toBe(true);
    expect(Number.isInteger(r.reste)).toBe(true);
    expect(r.lettre + r.reste).toBe(r.total);
  });
});
