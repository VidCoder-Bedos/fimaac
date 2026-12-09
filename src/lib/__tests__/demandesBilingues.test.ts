import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { CATALOGUE, texteur, type Cle } from "../i18n";

const src = readFileSync(resolve(__dirname, "../../pages/Requests.tsx"), "utf8");
const cles = Object.keys(CATALOGUE.fr).filter((c) => c.startsWith("demandes.")) as Cle[];

describe("P207 > la coquille des demandes", () => {
  it("toutes ses clés sont utilisées et leurs paramètres sont identiques", () => {
    expect(cles.length).toBeGreaterThanOrEqual(9);
    for (const cle of cles) {
      expect(src).toContain(`"${cle}"`);
      expect(CATALOGUE.en[cle].trim()).toBeTruthy();
      const places = (texte: string) => [...texte.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
      expect(places(CATALOGUE.en[cle])).toEqual(places(CATALOGUE.fr[cle]));
    }
  });
  it("traduit les demandes documentaires sans changer les codes sauvegardés", () => {
    expect(texteur("en")("demandes.statut.received")).toBe("Received");
    expect(texteur("en")("demandes.docs.statutAria", { nom: "Invoice" })).toBe("Status of request Invoice");
    expect(texteur("en")("demandes.recurrence.quarterly")).toBe("Quarterly");
    expect(src).toContain('value={st}>{tr(DOC_REQUEST_STATUS_LABELS[st])}');
    expect(src).toContain('createDocumentRequest({ companyId, ...form');
    expect(src).toContain('aria-label={tr("demandes.docs.supprimerAria", { nom: r.docType })}');
  });
  it("traduit sans changer les identifiants d'onglets", () => {
    expect(texteur("en")("demandes.titre", { nom: "ACME" })).toBe("Requests & templates — ACME");
    expect(src).toContain('const ONGLETS: string[] = ["docs", "templates", "library", "tax", "client"]');
    expect(src).toContain('raisonSansDossier(langue)');
  });
});
