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

const REGLES_NOMMEES: Record<string, string> = {
  "src/lib/contrast.ts:PALETTE": "les teintes du produit, mesurées par les tests de contraste",
  "src/lib/contrast.ts:NON_TEXT_MIN": "le seuil WCAG 1.4.11, nommé une seule fois",
  "src/lib/contrast.ts:wcagLevel": "la règle AA/AAA sur un rapport de contraste",
  "src/lib/contrast.ts:bestTextRatio": "« même la meilleure encre échoue-t-elle ? » — posée sur les couleurs venues des données",
  "src/lib/engine/index.ts:runEngine": "oracle de contre-vérification, interdit hors `__tests__` (engineOracle.test.ts)",
  "src/lib/pays.ts:paysInfo": "la fiche pays du catalogue (libellé, zone), donnée de référence",
  "src/lib/toast.ts:resetToasts": "remise à zéro d'un magasin de module : le seul moyen de tester un état global",
  "src/lib/i18n.ts:CATALOGUE": "les deux catalogues de langue, lus par la garde de parité fr/en (mêmes clés, aucune valeur vide)",
  "src/lib/store.ts:attendreMutations": "la file de mutations rendue attendable : le seul moyen d'observer un état après coup sans parier sur un délai (P190)",
};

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

  it("le compte des exports de test seul ne remonte plus", () => {
    // P91 — 111 exports de test seul sur la base de la P90 ; 105 après avoir
    // supprimé les doublons et branché ce qui manquait à l'écran. Le plafond
    // force la question à se reposer si un nouvel export n'est plus utilisé
    // que par son test.
    // P190 — le plafond n'est plus un nombre posé à la main : il vaut le fond
    // (98 constats) **plus les règles nommées**. Ajouter une règle justifiée
    // est donc le seul chemin pour dépasser 105 ; un export muet de plus, lui,
    // fait toujours échouer.
    expect(analyse.compte.tests).toBeLessThanOrEqual(98 + Object.keys(REGLES_NOMMEES).length);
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

/**
 * P91 — Un export que seul un test importe n'est pas une API.
 *
 * Sur les 111 exports « utilisés seulement par des tests » de la P90, treize
 * n'étaient référencés **nulle part** dans l'application, pas même dans leur
 * propre fichier : le test était leur unique client. Sept ont été supprimés
 * (doublons d'un chemin vivant, ou promesse vide), deux branchés (`describeCompletion`
 * sur l'écran Liasse, `fiscalCheckDecisionsFor` aux deux écrans de contrôle).
 *
 * Restent sept qui ne sont pas des commodités mais des **règles nommées**, de
 * la donnée de référence ou une couture d'oracle. La liste est fermée : un
 * export ajouté demain qui ne vivrait que par son test fait échouer la CI.
 */
describe("P91 — aucun export ne survit par son seul test", () => {
  const analyse = analyserExports(process.cwd());


  it("les exports sans usage applicatif ni usage interne sont exactement les règles nommées", () => {
    const orphelins = analyse.resultat
      .filter((r) => r.categorie === "tests" && r.interne === 0)
      .map((r) => `${r.fichier}:${r.nom}`)
      .sort();
    expect(orphelins, "un export que seul un test appelle doit être branché, supprimé, ou justifié ici").toEqual(
      Object.keys(REGLES_NOMMEES).sort(),
    );
  });

  it("chaque règle gardée dit pourquoi elle n'est pas une promesse vide", () => {
    for (const [cle, raison] of Object.entries(REGLES_NOMMEES)) {
      expect(raison.length, cle).toBeGreaterThan(20);
    }
  });
});
