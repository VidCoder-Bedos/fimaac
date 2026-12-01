/**
 * P124 — Un tableau se parcourt au clavier.
 *
 * Défaut mesuré avant ce lot : les lignes de la balance étaient cliquables et
 * ouvrables au double-clic, mais **aucune n'était focusable** — un utilisateur au
 * clavier ne pouvait pas les atteindre, et le registre le disait depuis la
 * première revue (« navigation par flèches : seulement la palette ⌘K »).
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { estToucheTableau, prochainIndex } from "../navigationTableau";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

describe("P124 > les flèches déplacent la ligne courante", () => {
  it("descend et remonte d'une ligne", () => {
    expect(prochainIndex(0, "ArrowDown", 5)).toBe(1);
    expect(prochainIndex(3, "ArrowUp", 5)).toBe(2);
  });

  it("ne sort jamais du tableau : un tableau n'est pas un carrousel", () => {
    expect(prochainIndex(4, "ArrowDown", 5)).toBe(4);
    expect(prochainIndex(0, "ArrowUp", 5)).toBe(0);
  });

  it("Home et End vont aux extrémités", () => {
    expect(prochainIndex(3, "Home", 5)).toBe(0);
    expect(prochainIndex(1, "End", 5)).toBe(4);
  });

  it("sans focus, la première flèche entre par l'extrémité correspondante", () => {
    expect(prochainIndex(-1, "ArrowDown", 5)).toBe(0);
    expect(prochainIndex(-1, "ArrowUp", 5)).toBe(4);
    expect(prochainIndex(-1, "Home", 5)).toBe(0);
  });

  it("un tableau vide ne donne aucun focus", () => {
    expect(prochainIndex(-1, "ArrowDown", 0)).toBe(-1);
    expect(prochainIndex(0, "End", 0)).toBe(-1);
  });

  it("une seule ligne : toutes les touches restent dessus", () => {
    for (const t of ["ArrowDown", "ArrowUp", "Home", "End"] as const) {
      expect(prochainIndex(0, t, 1)).toBe(0);
    }
  });
});

describe("P124 > seules quatre touches concernent le parcours", () => {
  it("les flèches, Home et End sont reconnues", () => {
    for (const t of ["ArrowDown", "ArrowUp", "Home", "End"]) expect(estToucheTableau(t)).toBe(true);
  });

  it("Tab, Entrée et les lettres restent au navigateur", () => {
    for (const t of ["Tab", "Enter", "a", "PageDown", " "]) expect(estToucheTableau(t)).toBe(false);
  });
});

describe("P124 > la balance câble le parcours (garde de source)", () => {
  const source = lire("src/pages/Accounting.tsx");

  it("une seule ligne est dans l'ordre de tabulation", () => {
    expect(source).toContain("tabIndex={index === Math.min(ligneFocus, ordered.length - 1) ? 0 : -1}");
  });

  it("les flèches passent par la fonction pure, pas par une copie", () => {
    expect(source).toContain("if (!estToucheTableau(e.key)) return;");
    expect(source).toContain("const suivant = prochainIndex(index, e.key, ordered.length);");
    expect(source).toContain("lignesRef.current[suivant]?.focus();");
  });

  it("Entrée ouvre la fiche du compte, comme le double-clic", () => {
    expect(source).toContain('if (e.key === "Enter" && onOpen) {');
    expect(source).toContain("onOpen(ordered[index].code);");
  });

  it("le tableau dit son parcours au lecteur d'écran", () => {
    expect(source).toContain('aria-label="Balance générale — parcourez les lignes avec les flèches, ouvrez avec Entrée"');
  });
});
