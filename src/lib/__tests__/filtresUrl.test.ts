/**
 * P104 — Les filtres aussi ont une adresse : le journal et les obligations.
 *
 * La P103 a mis le dossier de pièces dans l'URL. Le registre (point 13) disait
 * la même chose pour « les filtres des autres écrans » : le statut du journal
 * (`useState("all")`, `src/pages/Accounting.tsx`) et les deux filtres du centre
 * d'obligations (`filterCat`, `filterStatus`, `src/pages/Obligations.tsx`)
 * étaient perdus au rechargement et impossibles à partager. Un filtre ne coûte
 * qu'un paramètre : encore faut-il qu'il soit validé et qu'il ne salisse pas
 * l'URL.
 *
 * Contrat (le même que le dossier, P103) : valeur validée contre la liste
 * réelle, valeur inconnue ignorée, **défaut non écrit**, autres paramètres
 * conservés. Différence assumée : un filtre *remplace* l'entrée d'historique
 * (ce n'est pas une navigation), un dossier en *pousse* une.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { ecrireValeur, lireValeur } from "../filtresUrl";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

const STATUTS = ["all", "draft", "in_review", "validated", "rejected"];

describe("P104 > lire un filtre", () => {
  it("rend la valeur demandée quand elle est valide", () => {
    expect(lireValeur("?statut=draft", "statut", STATUTS, "all")).toBe("draft");
    expect(lireValeur("statut=validated", "statut", STATUTS, "all")).toBe("validated");
  });

  it("une valeur inconnue retombe sur le défaut, sans erreur", () => {
    expect(lireValeur("?statut=brouillon", "statut", STATUTS, "all")).toBe("all");
    expect(lireValeur("?statut=", "statut", STATUTS, "all")).toBe("all");
    expect(lireValeur("", "statut", STATUTS, "all")).toBe("all");
    expect(lireValeur("?autre=draft", "statut", STATUTS, "all")).toBe("all");
  });
});

describe("P104 > écrire un filtre", () => {
  it("le défaut n'est pas écrit : une URL propre reste propre", () => {
    expect(ecrireValeur("all", "statut", STATUTS, "all")).toBe("");
  });

  it("écrit la valeur non par défaut", () => {
    expect(ecrireValeur("rejected", "statut", STATUTS, "all")).toBe("?statut=rejected");
  });

  it("fait l'aller-retour", () => {
    for (const v of STATUTS) {
      expect(lireValeur(ecrireValeur(v, "statut", STATUTS, "all"), "statut", STATUTS, "all")).toBe(v);
    }
  });

  it("conserve les autres paramètres (onglet, dossier, recherche)", () => {
    const q = ecrireValeur("draft", "statut", STATUTS, "all", "?onglet=entries&dossier=achat");
    expect(q).toContain("onglet=entries");
    expect(q).toContain("dossier=achat");
    expect(q).toContain("statut=draft");
  });

  it("revient au défaut en retirant le paramètre, pas en l'écrivant vide", () => {
    expect(ecrireValeur("all", "statut", STATUTS, "all", "?statut=draft")).toBe("");
    // Et une valeur invalide n'écrit rien non plus.
    expect(ecrireValeur("brouillon", "statut", STATUTS, "all")).toBe("");
  });
});

describe("P104 > les écrans suivent leur adresse", () => {
  const comptabilite = lire("src/pages/Accounting.tsx");
  const obligations = lire("src/pages/Obligations.tsx");
  const hook = lire("src/lib/useOngletUrl.ts");

  it("le filtre du journal vient de l'URL, plus d'un état local", () => {
    expect(comptabilite).toContain('useFiltreUrl("statut", FILTRES_JOURNAL, "all")');
    expect(comptabilite).not.toContain('useState("all")');
    // La liste des valeurs valides est nommée une fois et sert aussi aux boutons.
    expect(comptabilite).toContain("const FILTRES_JOURNAL = [");
    expect(comptabilite).toContain("{FILTRES_JOURNAL.map((s) => (");
  });

  it("les deux filtres d'obligations viennent de l'URL", () => {
    expect(obligations).toContain('useFiltreUrl("categorie"');
    expect(obligations).toContain('useFiltreUrl("etat"');
    expect(obligations).not.toContain('useState("all")');
    // Les valeurs valides sont les catégories réellement présentes.
    expect(obligations).toContain('["all", ...categories]');
  });

  it("la mécanique d'URL reste écrite une fois (garde de la P82)", () => {
    expect(hook).toContain("export function useFiltreUrl(");
    expect(comptabilite).not.toContain("setParams(");
    expect(obligations).not.toContain("setParams(");
  });

  it("un filtre remplace l'historique, un dossier le pousse", () => {
    // Deux intentions différentes, écrites à côté l'une de l'autre.
    const filtre = hook.slice(hook.indexOf("export function useFiltreUrl("));
    expect(filtre).toContain("{ replace: true }");
    const dossier = hook.slice(hook.indexOf("export function useDossierUrl("), hook.indexOf("export function useFiltreUrl(") === -1 ? undefined : hook.indexOf("export function useFiltreUrl("));
    expect(dossier).not.toContain("{ replace: true }");
  });
});
