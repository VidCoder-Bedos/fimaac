import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { CATALOGUE, texteur, type Cle } from "../i18n";

const source = readFileSync(resolve(__dirname, "../../pages/Documents.tsx"), "utf8");
const cles = Object.keys(CATALOGUE.fr).filter((cle) => cle.startsWith("documents.")) as Cle[];

describe("P206 > navigation et vides des documents", () => {
  it("les clés sont traduites, utilisées et ont les mêmes paramètres", () => {
    expect(cles.length).toBe(22);
    for (const cle of cles) {
      expect(source).toContain(`"${cle}"`);
      expect(CATALOGUE.en[cle].trim()).toBeTruthy();
      const places = (texte: string) => [...texte.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
      expect(places(CATALOGUE.en[cle]), cle).toEqual(places(CATALOGUE.fr[cle]));
    }
  });

  it("traduit les dossiers sans traduire leurs identifiants", () => {
    expect(texteur("en")("documents.dossier.achat")).toBe("Purchase invoices");
    expect(texteur("fr")("documents.dossier.achat")).toBe("Factures d'achat");
    expect(source).toContain('{ id: "achat", cle: "documents.dossier.achat"');
    expect(source).toContain("const DOC_FOLDER_IDS = FOLDERS.map((f) => f.id as string);");
    expect(texteur("en")("documents.exercice", { annee: "2026" })).toBe("Financial year 2026");
  });

  it("passe la langue aux deux raisons et aux libellés de sélection", () => {
    expect(source).toContain("raisonSansDossierDocumente(langue)");
    expect(source).toContain("libelleSelection,\n  }, langue)");
    expect(source).toContain("folderLabel(sel.folder, langue)");
    expect(source).toContain('langue === "en" ? "en-GB" : "fr-FR"');
    expect(source).toContain('aria-label={tr("documents.chercher")}');
  });
});
