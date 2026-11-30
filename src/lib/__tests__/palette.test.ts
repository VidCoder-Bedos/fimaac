/**
 * P37 — La palette séquentielle, mesurée.
 *
 * Les tests de la PR #47 toléraient les teintes pâles par dérogation : c'était
 * un pansement. Ici la couleur est une donnée vérifiée — seuil non-textuel,
 * ordre de la rampe, unicité, déterminisme, et zéro hex dans les écrans.
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
// P91 — les seuils WCAG viennent de `contrast.ts`, seule définition du produit.
import { contrastRatio, PALETTE, NON_TEXT_MIN, TEXT_MIN } from "../contrast";
import {
  CHARGE_RAMP,
  PRODUIT_RAMP,
  SERIE_INK,
  SEUIL_INK,
  ramp,
  rampColor,
  seuilInk,
} from "../palette";

const ROOT = resolve(__dirname, "../../..");
const read = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

describe("P37 > chaque teinte de rampe atteint le seuil non-textuel", () => {
  it("charges : toutes ≥ 3:1 sur le fond des cartes", () => {
    for (const hex of CHARGE_RAMP) {
      expect(contrastRatio(hex, PALETTE.white), `${hex}`).toBeGreaterThanOrEqual(NON_TEXT_MIN);
    }
  });

  it("produits : toutes ≥ 3:1 sur le fond des cartes", () => {
    for (const hex of PRODUIT_RAMP) {
      expect(contrastRatio(hex, PALETTE.white), `${hex}`).toBeGreaterThanOrEqual(NON_TEXT_MIN);
    }
  });

  it("les teintes abandonnées échouent bien (mesure, pas intuition)", () => {
    // Les anciennes teintes de composition : la dérogation de la PR #47 disait
    // vrai, elles ne tenaient pas le seuil.
    for (const old of ["#34d399", "#6ee7b7", "#a3e635", "#84cc16", "#a78bfa", "#c084fc"]) {
      expect(contrastRatio(old, PALETTE.white), old).toBeLessThan(NON_TEXT_MIN);
    }
  });

  it("aucune teinte en double, ni dans une rampe ni entre les deux", () => {
    // Les encres de série sont volontairement des pas de rampe (une série
    // unique reprend la teinte de sa famille) : l'unicité porte sur les rampes.
    expect(new Set(CHARGE_RAMP).size).toBe(CHARGE_RAMP.length);
    expect(new Set(PRODUIT_RAMP).size).toBe(PRODUIT_RAMP.length);
    const overlap = CHARGE_RAMP.filter((hex) => (PRODUIT_RAMP as readonly string[]).includes(hex));
    expect(overlap).toEqual([]);
  });

  it("chaque rampe descend en contraste : deux parts voisines se distinguent", () => {
    for (const famille of ["charges", "produits"] as const) {
      const ratios = ramp(famille).map((hex) => contrastRatio(hex, PALETTE.white));
      for (let i = 1; i < ratios.length; i++) {
        expect(ratios[i], `${famille} ${i}`).toBeLessThan(ratios[i - 1]);
      }
      // écart minimal mesurable entre deux voisines : 0,25 point de contraste
      for (let i = 1; i < ratios.length; i++) {
        expect(ratios[i - 1] - ratios[i], `${famille} ${i}`).toBeGreaterThanOrEqual(0.25);
      }
    }
  });

  it("les encres de série et de seuil passent le seuil du texte (4,5:1)", () => {
    for (const [k, hex] of Object.entries({ ...SERIE_INK, ...SEUIL_INK })) {
      expect(contrastRatio(hex, PALETTE.white), k).toBeGreaterThanOrEqual(TEXT_MIN);
    }
  });

  it("le seuil de qualité choisit l'encre par la mesure", () => {
    expect(seuilInk(96)).toBe(SEUIL_INK.ok);
    expect(seuilInk(80)).toBe(SEUIL_INK.ok);
    expect(seuilInk(79)).toBe(SEUIL_INK.warn);
    expect(seuilInk(60)).toBe(SEUIL_INK.warn);
    expect(seuilInk(59)).toBe(SEUIL_INK.bad);
    expect(seuilInk(0)).toBe(SEUIL_INK.bad);
  });
});

describe("P37 > la rampe ne fabrique jamais une teinte", () => {
  it("rend exactement la teinte de l'index, de façon déterministe", () => {
    expect(rampColor("charges", 0)).toBe(CHARGE_RAMP[0]);
    expect(rampColor("charges", 3)).toBe(CHARGE_RAMP[3]);
    expect(rampColor("produits", 2)).toBe(PRODUIT_RAMP[2]);
    expect(rampColor("produits", 2)).toBe(rampColor("produits", 2));
  });

  it("au-delà de la rampe, elle recommence au lieu d'éclaircir", () => {
    expect(rampColor("produits", PRODUIT_RAMP.length)).toBe(PRODUIT_RAMP[0]);
    // P91 — `rampColors` n'avait aucun appelant ; l'invariant se vérifie sur
    // l'index, qui est bien ce que les séries demandent.
    const vingt = Array.from({ length: 20 }, (_, i) => rampColor("charges", i));
    expect(vingt).toHaveLength(20);
    expect(new Set(vingt).size).toBe(CHARGE_RAMP.length); // aucune invention
    for (const hex of vingt) expect(contrastRatio(hex, PALETTE.white)).toBeGreaterThanOrEqual(NON_TEXT_MIN);
  });

  it("un index absurde retombe sur la première teinte", () => {
    expect(rampColor("charges", -3)).toBe(CHARGE_RAMP[3]); // abs() : -3 → 3
    expect(rampColor("charges", Number.NaN)).toBe(CHARGE_RAMP[0]);
  });

  it("la rampe rendue n'est pas une copie mutable", () => {
    const r = ramp("charges");
    expect(Object.isFrozen(r)).toBe(false); // tableau readonly par le type, pas par le runtime
    expect(ramp("charges")).toBe(CHARGE_RAMP); // même référence : pas de clone par appel
  });
});

describe("P37 > les écrans lisent la palette, ils ne la recopient pas", () => {
  it("le module d'analytique ne porte plus de couleur morte", () => {
    const src = read("src/lib/analytics.ts");
    expect(src.match(/#[0-9a-fA-F]{6}/g) ?? []).toEqual([]);
    expect(src).not.toContain("color: ");
  });

  it("le cockpit et la conformité passent par les encres mesurées", () => {
    const dash = read("src/pages/Dashboard.tsx");
    expect(dash.match(/#[0-9a-fA-F]{6}/g) ?? []).toEqual([]);
    expect(dash).toContain("SERIE_INK");
    for (const f of ["src/pages/Financials.tsx", "src/pages/ConformityWorkshop.tsx"]) {
      expect(read(f)).toContain("seuilInk(");
    }
  });

  it("les graphiques n'ont plus de couleur de série en dur", () => {
    const charts = read("src/components/charts.tsx");
    expect(charts).not.toContain('"#6366f1"');
    expect(charts).toContain("SERIE_INK.ca");
    expect(charts).toContain("seuilInk(");
  });
});
