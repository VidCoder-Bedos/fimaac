import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { CATALOGUE, texteur, type Cle } from "../i18n";
import { relativeTime } from "../format";

const source = readFileSync(resolve(__dirname, "../../pages/Documents.tsx"), "utf8");
const cles = Object.keys(CATALOGUE.fr).filter((cle) => cle.startsWith("documents.")) as Cle[];

describe("P206 > navigation et vides des documents", () => {
  it("les clés sont traduites, utilisées et ont les mêmes paramètres", () => {
    expect(cles.length).toBeGreaterThanOrEqual(43);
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

  it("traduit les modales sans modifier les codes de nature", () => {
    expect(texteur("en")("documents.upload.fichiers", { nombre: 2 })).toBe("2 file(s) selected");
    expect(texteur("en")("documents.nature.invoice")).toBe("Invoice");
    expect(source).toContain('{ id: "invoice", cle: "documents.nature.invoice"');
    expect(source).toContain("setDocCategory(docId, cat)");
    expect(source).toContain('title={tr("documents.reclasser")}');
  });

  it("traduit les statuts et les diagnostics sans changer les codes", () => {
    expect(texteur("en")("documents.statut.non_classe")).toBe("Unfiled");
    expect(texteur("fr")("documents.statut.non_classe")).toBe("Non classé");
    expect(texteur("en")("documents.ocr.faible", { nombre: 2 })).toContain("2 field(s)");
    expect(source).toContain('d.docStatus === "non_classe"');
    expect(source).toContain('setDocStatus(d.id, "archive")');
  });

  it("formate le temps relatif dans la langue demandée, français par défaut", () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date("2026-01-10T12:00:00Z"));
      const date = "2026-01-09T12:00:00Z";
      expect(relativeTime(date)).toBe("hier");
      expect(relativeTime(date, "en")).toBe("yesterday");
      expect(relativeTime(null, "en")).toBe("—");
    } finally {
      vi.useRealTimers();
    }
  });

  it("l'écran traduit garde ses diagnostics, ses libellés et ses avertissements d'origine", () => {
    const sansCommentaires = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    expect(sansCommentaires.match(/[À-ÿ]/g) ?? []).toEqual([]);
    expect(source).toContain('bilanConfiance(read, undefined, langue)');
    expect(source).toContain('aria-label={libelleChampOcr(def.key, langue)}');
    expect(source).toContain('tr("documents.editor.notesOrigine")');
    expect(source).toContain('read[def.key]?.note');
    expect(source).toContain('{bilanEditor.phrase}');
    expect(texteur("en")("documents.lecture.uncertain")).toBe("To confirm");
    expect(texteur("en")("documents.editor.incertain", { confiance: 40 })).toContain("40 %");
  });

  it("passe la langue aux deux raisons et aux libellés de sélection", () => {
    expect(source).toContain("raisonSansDossierDocumente(langue)");
    expect(source).toContain("libelleSelection,\n  }, langue)");
    expect(source).toContain("folderLabel(sel.folder, langue)");
    expect(source).toContain('langue === "en" ? "en-GB" : "fr-FR"');
    expect(source).toContain('aria-label={tr("documents.chercher")}');
  });
});
