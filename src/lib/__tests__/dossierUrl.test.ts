/**
 * P103 — Un dossier de pièces a son adresse.
 *
 * Le registre (point 13) laissait écrit : « les sous-vues qui ne sont pas des
 * Tabs (filtres) restent hors URL ». C'était l'état de l'écran Documents : le
 * dossier ouvert était un `useState`, donc perdu au rechargement, impossible à
 * partager, absent de l'historique du navigateur — alors que les onglets, eux,
 * sont dans l'URL depuis la P77.
 *
 * Ce que ce test défend :
 *   · une adresse valide ouvre exactement ce dossier ;
 */

import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { ecrireDossier, lireDossier } from "../filtresUrl";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

const DOSSIERS = ["achat", "vente", "banque", "caisse", "paie"];

describe("P103 > lire une adresse de dossier", () => {
  it("lit exercice, mois et dossier", () => {
    expect(lireDossier("?exercice=2026&mois=3&dossier=achat", DOSSIERS)).toEqual({ exercise: "2026", month: 3, folder: "achat" });
  });

  it("une valeur inconnue est ignorée, jamais une erreur", () => {
    expect(lireDossier("?mois=42&dossier=inexistant&exercice=26", DOSSIERS)).toEqual({});
    expect(lireDossier("", DOSSIERS)).toEqual({});
    expect(lireDossier("?mois=0", DOSSIERS)).toEqual({});
    expect(lireDossier("?mois=décembre", DOSSIERS)).toEqual({});
  });

  it("accepte la chaîne avec ou sans « ? »", () => {
    expect(lireDossier("dossier=vente", DOSSIERS)).toEqual({ folder: "vente" });
    expect(lireDossier("?dossier=vente", DOSSIERS)).toEqual({ folder: "vente" });
  });

  it("le dossier doit appartenir à la liste de l'écran", () => {
    expect(lireDossier("?dossier=douane", DOSSIERS).folder).toBeUndefined();
  });
});

describe("P103 > écrire une adresse de dossier", () => {
  it("n'écrit que ce qui est valide, et rien pour la racine", () => {
    expect(ecrireDossier({}, DOSSIERS)).toBe("");
    expect(ecrireDossier({ exercise: "2026", month: 3, folder: "achat" }, DOSSIERS)).toBe("?exercice=2026&mois=3&dossier=achat");
    expect(ecrireDossier({ month: 13, folder: "inexistant" }, DOSSIERS)).toBe("");
  });

  it("fait l'aller-retour : ce qui est écrit se relit à l'identique", () => {
    const dossier = { exercise: "2025", month: 12, folder: "paie" };
    expect(lireDossier(ecrireDossier(dossier, DOSSIERS), DOSSIERS)).toEqual(dossier);
  });

  it("conserve les autres paramètres de l'URL", () => {
    const q = ecrireDossier({ folder: "vente" }, DOSSIERS, "?onglet=entries&q=fac");
    expect(q).toContain("onglet=entries");
    expect(q).toContain("q=fac");
    expect(q).toContain("dossier=vente");
  });

  it("retire un paramètre devenu invalide au lieu de le laisser traîner", () => {
    // Ouvrir la racine d'un dossier où `mois` était posé doit nettoyer l'adresse.
    expect(ecrireDossier({ folder: "achat" }, DOSSIERS, "?mois=3&exercice=2026")).toBe("?dossier=achat");
  });
});

describe("P103 > l'écran Documents suit son adresse", () => {
  const src = lire("src/pages/Documents.tsx");

  it("le dossier vient de l'URL, plus d'un état local", () => {
    expect(src).toContain("const [sel, setSel] = useDossierUrl(DOC_FOLDER_IDS);");
    expect(src).not.toContain("useState<{ exercise?: string");
  });

  it("« À classer » reste une vue locale, séparée du dossier", () => {
    expect(src).toContain("const [aClasser, setAClasser] = useState(false);");
    expect(src).toContain("if (aClasser) list = nonClasse;");
    // Plus aucune référence à l'ancien couple dossier/vue.
    expect(src).not.toContain("sel.toclass");
  });

  it("les identifiants de dossiers valides sont ceux de l'écran", () => {
    expect(src).toContain("const DOC_FOLDER_IDS = FOLDERS.map((f) => f.id as string);");
  });

  it("la mécanique d'URL reste écrite une fois (garde de la P82)", () => {
    const hook = lire("src/lib/useOngletUrl.ts");
    expect(hook).toContain("export function useDossierUrl(");
    // Un écran ne touche pas à `setParams` lui-même.
    expect(src).not.toContain("setParams(");
  });
});
