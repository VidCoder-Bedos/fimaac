/**
 * P141 — La recherche aussi a une adresse.
 *
 * Registre, point 13 : « la recherche `q` reste une frappe ». Les onglets, le
 * dossier, le statut, la catégorie, la classe de la balance vivent dans l'URL ;
 * les deux recherches de Comptabilité (plan comptable, plan des tiers) non :
 * recharger les perdait, et « regarde les comptes 401 » ne se partageait pas.
 *
 * Un texte libre ne se valide pas contre une liste : il se **borne** (espaces de
 * bord, longueur), et le vide retire le paramètre.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ecrireTexte, lireTexte, TEXTE_MAX } from "../filtresUrl";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

describe("P141 — lire une recherche dans l'adresse", () => {
  it("absente, vide ou seulement des espaces : pas de recherche", () => {
    expect(lireTexte("")).toBe("");
    expect(lireTexte("?onglet=tiers")).toBe("");
    expect(lireTexte("?q=")).toBe("");
    expect(lireTexte("?q=%20%20%20")).toBe("");
  });

  it("les espaces de bord tombent, ceux du milieu restent", () => {
    expect(lireTexte("?q=%20ciment%20portland%20")).toBe("ciment portland");
  });

  it("une valeur trop longue est ramenée à la borne, sans espaces de bord", () => {
    const long = lireTexte(`?q=${"a".repeat(TEXTE_MAX + 40)}`);
    expect(long).toHaveLength(TEXTE_MAX);
    expect(lireTexte(`?q=${"%20".repeat(50)}${"b".repeat(TEXTE_MAX)}`)).toHaveLength(TEXTE_MAX);
  });

  it("une autre clé se lit indépendamment", () => {
    expect(lireTexte("?q=client&filtre=4011", "filtre")).toBe("4011");
  });
});

describe("P141 — écrire une recherche dans l'adresse", () => {
  it("une valeur propre est écrite, les autres paramètres sont conservés", () => {
    expect(ecrireTexte("ciment", "q", "?onglet=tiers")).toBe("?onglet=tiers&q=ciment");
  });

  it("les espaces de bord ne s'écrivent pas", () => {
    expect(ecrireTexte("  ciment  ", "q", "?onglet=tiers")).toBe("?onglet=tiers&q=ciment");
  });

  it("effacer la recherche retire le paramètre, et l'URL propre reste propre", () => {
    expect(ecrireTexte("", "q", "?onglet=tiers&q=ciment")).toBe("?onglet=tiers");
    expect(ecrireTexte("   ", "q", "?q=ciment")).toBe("");
    expect(ecrireTexte("", "q", "?q=")).toBe("");
  });

  it("une valeur trop longue est bornée à l'écriture", () => {
    const q = ecrireTexte("x".repeat(TEXTE_MAX + 200), "q", "");
    expect(new URLSearchParams(q.slice(1)).get("q")).toHaveLength(TEXTE_MAX);
  });

  it("les caractères qui ont un sens dans une adresse survivent au voyage", () => {
    const q = ecrireTexte("R&D = 50 %", "q", "?onglet=chart");
    expect(q).toBe("?onglet=chart&q=R%26D+%3D+50+%25");
    expect(lireTexte(q)).toBe("R&D = 50 %");
  });

  it("une clé quelconque, un défaut quelconque : le contrat ne dépend pas de « q »", () => {
    expect(ecrireTexte("Lomé", "ville", "?q=x")).toBe("?q=x&ville=Lom%C3%A9");
    expect(lireTexte("?q=x&ville=Lom%C3%A9", "ville")).toBe("Lomé");
  });
});

describe("P141 — les écrans de Comptabilité passent par l'adresse (gardes de source)", () => {
  const comptabilite = lire("src/pages/Accounting.tsx");

  it("les deux recherches lisent et écrivent `?q=`", () => {
    expect(comptabilite.match(/useRechercheUrl\("q"\)/g)).toHaveLength(2);
    // Plus aucun état local pour la recherche : l'adresse fait foi.
    expect(comptabilite).not.toContain('const [q, setQ] = useState("");');
  });

  it("les champs sont bornés comme l'adresse", () => {
    expect(comptabilite.match(/maxLength=\{TEXTE_MAX\}/g)).toHaveLength(2);
    expect(comptabilite).toContain('import { TEXTE_MAX } from "../lib/filtresUrl";');
  });

  it("la frappe remplace l'entrée d'historique, elle n'en crée pas une par lettre", () => {
    const hook = lire("src/lib/useOngletUrl.ts");
    expect(hook).toContain("export function useRechercheUrl(cle = \"q\", max = TEXTE_MAX)");
    expect(hook).toContain("setParams(new URLSearchParams(q.slice(1)), { replace: true });");
    expect(hook).toContain("const q = ecrireTexte(nouvelle, cle, recherche, max);");
  });
});
