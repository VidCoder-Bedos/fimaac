/**
 * P83 — L'audit des exports dit la vérité.
 *
 * L'audit d'origine annonçait « 478 exports sans usage » en mélangeant trois
 * choses : les exports vraiment morts, ceux que leur propre fichier utilise
 * (seul le mot `export` est inutile), et ceux que seuls les tests utilisent.
 * P87 — les deux premières catégories sont maintenant **vides** : les exports
 * morts ont été supprimés (P83) et le mot `export` a été retiré de ce que
 * personne n'importe (P87). Les tests seuls restent à trancher, séparément.
 */
import { describe, expect, it } from "vitest";
import { analyserExports } from "../../../scripts/dead-exports.mjs";

describe("P83 — aucun export mort", () => {
  const analyse = analyserExports(process.cwd());
  const nonVivants = analyse.resultat;

  it("le compte est celui d'un audit honnête", () => {
    // 1 044 exports avant la P87, 819 après le retrait de 225 mots inutiles.
    expect(analyse.compte.total).toBeGreaterThan(800);
    expect(analyse.compte.vivant + analyse.compte.mort + analyse.compte.interne + analyse.compte.tests + analyse.compte.archive).toBe(analyse.compte.total);
  });

  it("aucun export n'est référencé nulle part", () => {
    const morts = nonVivants.filter((r) => r.categorie === "mort").map((r) => `${r.fichier}: ${r.nom}`);
    expect(morts, `exports morts à retirer (node scripts/retirer-exports-morts.mjs) :\n${morts.join("\n")}`).toEqual([]);
  });

  it("les exports dont l'application dépend sont bien vus comme vivants", () => {
    // Contrôle négatif : si l'analyse se trompait dans ce sens, le test
    // « aucun mort » ci-dessus serait vert pour de mauvaises raisons.
    const cites = nonVivants.map((r) => r.nom);
    for (const nom of ["buildStatements", "useOngletUrl", "lignesIncoherentes", "reparerGroupeTiers", "useDB", "incoherencesTiers"]) {
      expect(cites, `${nom} est utilisé par l'application et ne doit pas être classé à part`).not.toContain(nom);
    }
  });

  it("les modules archivés sont comptés à part, pas comme des promesses", () => {
    expect(analyse.compte.archive).toBeGreaterThan(0);
    expect(nonVivants.some((r) => r.fichier.includes("/archive/"))).toBe(false);
  });
});

describe("P87 — aucun export inutile", () => {
  const analyse = analyserExports(process.cwd());

  it("aucun nom n'est exporté pour être utilisé par son seul fichier", () => {
    const internes = analyse.resultat
      .filter((r) => r.categorie === "interne")
      .map((r) => `${r.fichier}: ${r.nom}`);
    expect(
      internes,
      `exports dont le mot \`export\` ne sert à rien (node scripts/retirer-exports-morts.mjs --internes --appliquer) :\n${internes.join("\n")}`,
    ).toEqual([]);
  });

  it("le dépôt n'a pas été vidé de ses exports pour autant", () => {
    // Contrôle négatif : un script qui aurait tout refermé passerait le test
    // précédent en détruisant l'API. L'application doit encore exposer de quoi
    // vivre, et les exports de test seul ne sont pas concernés.
    expect(analyse.compte.vivant).toBeGreaterThan(600);
    expect(analyse.compte.tests).toBeGreaterThan(100);
    expect(analyse.compte.vivant + analyse.compte.tests + analyse.compte.archive).toBe(analyse.compte.total);
  });
});
