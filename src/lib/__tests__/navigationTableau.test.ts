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
import { gesteTableau, prochainIndex } from "../navigationTableau";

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
  // P125 : `estToucheTableau` est devenue interne, `gesteTableau` est la porte.
  it("les flèches, Home et End déplacent", () => {
    for (const t of ["ArrowDown", "ArrowUp", "Home", "End"]) expect(gesteTableau(t, true)).toBe("deplacer");
  });

  it("Tab et les lettres restent au navigateur", () => {
    for (const t of ["Tab", "a", "PageDown", " "]) expect(gesteTableau(t, true)).toBe("laisser");
    expect(gesteTableau("Enter", true)).toBe("ouvrir");
  });
});

describe("P124 > la balance câble le parcours (garde de source)", () => {
  const source = lire("src/pages/Accounting.tsx");

  it("une seule ligne est dans l'ordre de tabulation", () => {
    expect(source).toContain("tabIndex={index === Math.min(ligneFocus, ordered.length - 1) ? 0 : -1}");
  });

  it("les flèches passent par la fonction pure, pas par une copie", () => {
    expect(source).toContain("const geste = gesteTableau(e.key, e.target === e.currentTarget);");
    expect(source).toContain("const suivant = prochainIndex(index, e.key, ordered.length);");
    expect(source).toContain("lignesRef.current[suivant]?.focus();");
  });

  it("Entrée ouvre la fiche du compte, comme le double-clic", () => {
    expect(source).toContain('if (geste === "ouvrir") {');
    expect(source).toContain("onOpen(ordered[index].code);");
  });

  it("le tableau dit son parcours au lecteur d'écran", () => {
    expect(source).toContain('aria-label="Balance générale — parcourez les lignes avec les flèches, ouvrez avec Entrée"');
  });
});

describe("P125 > la ligne ne prend pas les touches de ses contrôles", () => {
  it("sur un contrôle de la ligne, la touche lui appartient", () => {
    for (const t of ["Enter", "ArrowDown", "ArrowUp", "Home", "End", "Tab", "a"]) {
      expect(gesteTableau(t, false)).toBe("laisser");
    }
  });

  it("sur la ligne elle-même, Entrée ouvre et les flèches déplacent", () => {
    expect(gesteTableau("Enter", true)).toBe("ouvrir");
    for (const t of ["ArrowDown", "ArrowUp", "Home", "End"]) expect(gesteTableau(t, true)).toBe("deplacer");
  });

  it("les autres touches restent au navigateur même sur la ligne", () => {
    for (const t of ["Tab", "a", "PageDown", " "]) expect(gesteTableau(t, true)).toBe("laisser");
  });

  it("une touche hors parcours ne déplace rien", () => {
    expect(prochainIndex(2, "PageDown", 5)).toBe(2);
    expect(prochainIndex(0, "Enter", 5)).toBe(0);
  });
});

describe("P125 > les deux tableaux câblent le geste (garde de source)", () => {
  const source = lire("src/pages/Accounting.tsx");

  it("la ligne ne prend la main que si c'est elle qui a le focus", () => {
    // une case à cocher qui reçoit Entrée doit cocher, jamais ouvrir la fiche ;
    // P126 en a ajouté un troisième (plan comptable) : on compte une garde par tableau câblé.
    expect(source.split("gesteTableau(e.key, e.target === e.currentTarget)").length - 1).toBeGreaterThanOrEqual(2);
  });

  it("le plan des tiers se parcourt et s'ouvre au clavier", () => {
    expect(source).toContain("const parcourirTiers = (e: React.KeyboardEvent<HTMLTableRowElement>, index: number) => {");
    expect(source).toContain("const suivant = prochainIndex(index, e.key, list.length);");
    expect(source).toContain("lignesTiersRef.current[suivant]?.focus();");
    expect(source).toContain("onOpen(list[index].collective, list[index].id);");
    expect(source).toContain('aria-label="Plan des tiers — parcourez les lignes avec les flèches, ouvrez la fiche avec Entrée"');
  });
});
