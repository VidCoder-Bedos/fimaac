import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { DocumentViewer, EntryAttachments } from "../../components/DocumentViewer";
import { CATALOGUE, type Cle } from "../i18n";
import { getDB } from "../store";
import type { DocumentItem, JournalEntry } from "../types";

const source = readFileSync(resolve(__dirname, "../../components/DocumentViewer.tsx"), "utf8");
const cles = Object.keys(CATALOGUE.fr).filter((cle) => cle.startsWith("viewer.")) as Cle[];
const doc = {
  id: "test-doc", companyId: "test-company", name: "preuve.pdf", category: "invoice",
  size: 2048, uploadedAt: "2026-01-09T12:00:00Z",
  extraction: { fields: { numero: "ABC-42", libre: "valeur libre" }, readable: false,
    warnings: ["Aucune valeur n'a été déduite.", "Diagnostic tiers inchangé"] },
} as unknown as DocumentItem;

describe("P209 > visionneuse et pièces jointes bilingues", () => {
  it("garde la parité des clés et leurs paramètres", () => {
    expect(cles.length).toBe(26);
    for (const cle of cles) {
      expect(source).toContain(`"${cle}"`);
      const places = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
      expect(places(CATALOGUE.en[cle]), cle).toEqual(places(CATALOGUE.fr[cle]));
      expect(CATALOGUE.en[cle].trim()).toBeTruthy();
    }
  });
  it("rend les données et diagnostics dans la langue, sans réécriture", () => {
    const db = getDB(); const original = db.preferences.langue;
    vi.useFakeTimers(); vi.setSystemTime(new Date("2026-01-10T12:00:00Z"));
    try {
      db.preferences.langue = "en";
      const avant = JSON.stringify(doc);
      const en = renderToStaticMarkup(createElement(DocumentViewer, { doc, onClose: () => {} }));
      expect(en).toContain("Invoice"); expect(en).toContain("Unreadable");
      expect(en).toContain("2 KB"); expect(en).toContain("yesterday");
      expect(en).toContain("No value was inferred."); expect(en).toContain("Diagnostic tiers inchangé");
      expect(en).toContain("Document / invoice number"); expect(en).toContain("ABC-42"); expect(en).toContain("valeur libre");
      expect(JSON.stringify(doc)).toBe(avant);
      db.preferences.langue = "fr";
      const fr = renderToStaticMarkup(createElement(DocumentViewer, { doc, onClose: () => {} }));
      expect(fr).toContain("Illisible"); expect(fr).toContain("2 Ko"); expect(fr).toContain("hier");
      expect(fr).toContain("Aucune valeur n&#x27;a été déduite.");
      const inconnu = { ...doc, category: "custom" } as unknown as DocumentItem;
      expect(renderToStaticMarkup(createElement(DocumentViewer, { doc: inconnu, onClose: () => {} }))).toContain("custom");
    } finally { db.preferences.langue = original; vi.useRealTimers(); }
  });
  it("rend les pièces liées, actions et noms accessibles sans toucher aux identifiants", () => {
    const db = getDB(); const original = db.preferences.langue; const companies = db.companies; const documents = db.documents;
    try {
      db.preferences.langue = "en";
      db.companies = [{ id: "test-company" } as typeof companies[number]];
      db.documents = [doc];
      const entry = { id: "e1", number: "AC-01", companyId: "test-company", label: "Écriture libre", date: "2026-01-01", attachmentDocIds: [doc.id] } as JournalEntry;
      const html = renderToStaticMarkup(createElement(EntryAttachments, { entry, onClose: () => {} }));
      expect(html).toContain("Attachments — AC-01"); expect(html).toContain("Unlink this document");
      expect(html).toContain("Unreadable"); expect(html).toContain("Add a new document");
      expect(html).toContain("preuve.pdf"); expect(entry.attachmentDocIds).toEqual(["test-doc"]);
      expect(source).toContain('linkDocumentToEntry(id, entry.id)');
      expect(source).toContain('unlinkDocumentFromEntry(d.id)');
      expect(source).toContain('value={i + 1}');
      expect(source).toContain('Date.UTC(2024, i, 1)');
    } finally { db.preferences.langue = original; db.companies = companies; db.documents = documents; }
  });
});
