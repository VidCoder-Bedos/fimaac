/**
 * P105 — Un filtre qui ne filtre rien.
 *
 * L'onglet « Bibliothèque » de l'écran Demandes affichait un `<Select>` de
 * catégorie dont la valeur n'était jamais lue : `cat` était déclaré, écrit par
 * le `<Select>`, et absent de l'expression de filtrage (`return true;`). La
 * liste des 49 modèles ne bougeait donc pas d'un pouce. Ces tests mesurent le
 * défaut, puis verrouillent la correction : la catégorie se résout par
 * l'identifiant du catalogue, le filtre est une adresse (`?categorie=`) et
 * l'écran vide dit la vraie raison de son vide.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { filtrerCatalogue, raisonListeVide } from "../bibliotheque";
import { TEMPLATE_CATALOG, TEMPLATE_CATEGORIES } from "../entryTemplates";
import type { EntryTemplate } from "../types";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

/** Les lignes `entryTemplates` du seed, réduites à ce que la bibliothèque lit. */
const catalogue = TEMPLATE_CATALOG.map((t) => ({ id: t.id, name: t.name }) as unknown as EntryTemplate);
const AUCUN = { categorie: "all", recherche: "" };

describe("P105 > le défaut mesuré : une catégorie ignorée ne filtre rien", () => {
  it("le catalogue a de quoi filtrer (10 catégories, 49 modèles)", () => {
    expect(catalogue.length).toBe(49);
    expect(TEMPLATE_CATEGORIES.length).toBe(10);
  });

  it("l'ancienne règle (recherche seule) rendait les 49 modèles quelle que soit la catégorie", () => {
    // Règle d'avant la P105, rejouée telle quelle : `cat` n'y figure pas.
    const ancienne = (_cat: string) => catalogue.filter(() => {
      const q = "";
      if (q && !("x".includes(q))) return false;
      return true;
    }).length;
    expect(ancienne("paie")).toBe(49);
    // Le filtre corrigé, lui, distingue : c'est l'écart qui prouve le défaut.
    expect(filtrerCatalogue(catalogue, { categorie: "paie", recherche: "" }).length).toBe(5);
  });

  it("chaque catégorie est un sous-ensemble strict et toutes couvrent le catalogue", () => {
    let somme = 0;
    for (const c of TEMPLATE_CATEGORIES) {
      const n = filtrerCatalogue(catalogue, { categorie: c.id, recherche: "" }).length;
      expect(n, c.id).toBeGreaterThan(0);
      expect(n, c.id).toBeLessThan(catalogue.length);
      somme += n;
    }
    // Aucun modèle sans catégorie, aucun modèle compté deux fois.
    expect(somme).toBe(catalogue.length);
  });
});

describe("P105 > filtrerCatalogue", () => {
  it("« Toutes catégories » rend tout, dans l'ordre du catalogue", () => {
    expect(filtrerCatalogue(catalogue, AUCUN).map((m) => m.id)).toEqual(catalogue.map((m) => m.id));
  });

  it("une catégorie inconnue ne filtre pas (défaut de la P104), elle ne vide pas la liste", () => {
    expect(filtrerCatalogue(catalogue, { categorie: "xyz", recherche: "" })).toHaveLength(49);
  });

  it("catégorie et recherche se combinent", () => {
    const ventes = filtrerCatalogue(catalogue, { categorie: "ventes", recherche: "" }).map((m) => m.name);
    const tva = filtrerCatalogue(catalogue, { categorie: "ventes", recherche: "tva" }).map((m) => m.name);
    expect(tva.length).toBeGreaterThan(0);
    expect(tva.length).toBeLessThan(ventes.length);
    for (const nom of tva) expect(ventes).toContain(nom);
  });

  it("la recherche ignore la casse et les espaces autour", () => {
    const a = filtrerCatalogue(catalogue, { categorie: "all", recherche: "  TVA  " });
    const b = filtrerCatalogue(catalogue, { categorie: "all", recherche: "tva" });
    expect(a.map((m) => m.id)).toEqual(b.map((m) => m.id));
    expect(a.length).toBeGreaterThan(0);
  });

  it("un modèle maison (hors catalogue) n'apparaît que sous « Toutes catégories »", () => {
    const maison = { id: "maison-1", name: "Modèle maison" } as unknown as EntryTemplate;
    const tous = [...catalogue, maison];
    expect(filtrerCatalogue(tous, AUCUN)).toHaveLength(50);
    expect(filtrerCatalogue(tous, { categorie: "paie", recherche: "" })).toHaveLength(5);
  });
});

describe("P105 > un écran vide dit pourquoi", () => {
  it("catalogue épuisé : « tous les modèles sont activés », sans bouton", () => {
    const r = raisonListeVide([], AUCUN);
    expect(r?.titre).toBe("Tous les modèles sont activés");
    expect(r?.reinitialiser).toBe(false);
  });

  it("catégorie vide alors qu'il reste des modèles : le filtre est nommé, pas le catalogue", () => {
    const r = raisonListeVide(catalogue, { categorie: "paie", recherche: "zzz" });
    expect(r?.titre).not.toBe("Tous les modèles sont activés");
    expect(r?.titre).toContain("deux filtres");
    expect(r?.description).toContain("49");
    expect(r?.reinitialiser).toBe(true);
  });

  it("catégorie seule vide : le message parle de la catégorie et propose de la retirer", () => {
    const r = raisonListeVide(catalogue, { categorie: "paie", recherche: "" });
    expect(r?.titre).toBe("Aucun modèle disponible dans cette catégorie");
    expect(r?.description).toContain("49 modèle(s) restent disponibles");
    expect(r?.reinitialiser).toBe(true);
  });

  it("recherche seule sans résultat : la recherche est citée entre guillemets", () => {
    const r = raisonListeVide(catalogue, { categorie: "all", recherche: "zzz" });
    expect(r?.titre).toBe("Aucun modèle ne contient « zzz »");
    expect(r?.reinitialiser).toBe(true);
  });

  it("sans filtre et avec des modèles, aucune raison d'être vide", () => {
    expect(raisonListeVide(catalogue, AUCUN)).toBeNull();
  });
});

describe("P105 > l'écran suit son adresse et applique son filtre", () => {
  const requetes = lire("src/pages/Requests.tsx");
  const bibliotheque = requetes.slice(requetes.indexOf("function LibraryTab("));

  it("la catégorie vient de l'URL et plus d'un état local", () => {
    expect(requetes).toContain('useFiltreUrl("categorie"');
    expect(bibliotheque.slice(0, 1200)).not.toContain('useState("all")');
    expect(bibliotheque).toContain("setCat");
  });

  it("la liste est filtrée par la fonction pure — plus de `.filter` local qui ignore `cat`", () => {
    expect(bibliotheque).toContain("filtrerCatalogue(catalog, { categorie: cat, recherche: q })");
    expect(bibliotheque).not.toContain("const list = catalog.filter(");
    // `cat` est réellement passé au filtre : il n'est plus seulement écrit.
    expect(bibliotheque).toMatch(/categorie:\s*cat/);
  });

  it("l'écran vide passe par `raisonListeVide` et peut retirer les filtres", () => {
    expect(bibliotheque).toContain("raisonListeVide(catalog, { categorie: cat, recherche: q }, langue)");
    expect(bibliotheque).not.toContain('title="Tous les modèles sont activés"');
    expect(bibliotheque).toContain('setCat("all")');
  });
});


describe("P207 > les vides du catalogue suivent la langue", () => {
  it("garde le sens et le geste pour chaque filtre", () => {
    expect(raisonListeVide([], AUCUN, "en")).toEqual({ titre: "All templates are active", description: "Find them in the “My templates” tab.", reinitialiser: false });
    expect(raisonListeVide(catalogue, { categorie: "ventes", recherche: "absent" }, "en")?.titre).toBe("No template matches both filters");
    expect(raisonListeVide(catalogue, { categorie: "ventes", recherche: "" }, "en")?.reinitialiser).toBe(true);
    expect(raisonListeVide(catalogue, { categorie: "all", recherche: "absent" }, "en")?.titre).toBe("No template contains “absent”");
    expect(raisonListeVide(catalogue, AUCUN, "en")).toBeNull();
    expect(raisonListeVide([], AUCUN, "de" as never)).toEqual(raisonListeVide([], AUCUN));
  });
});
