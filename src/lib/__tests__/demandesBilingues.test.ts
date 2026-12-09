import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { CATALOGUE, texteur, type Cle } from "../i18n";
import { fcfa } from "../format";

const src = readFileSync(resolve(__dirname, "../../pages/Requests.tsx"), "utf8");
const cles = Object.keys(CATALOGUE.fr).filter((c) => c.startsWith("demandes.")) as Cle[];

describe("P207 > la coquille des demandes", () => {
  it("toutes ses clés sont utilisées et leurs paramètres sont identiques", () => {
    expect(cles.length).toBeGreaterThanOrEqual(121);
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
  it("le français ne revient pas dans les clés anglaises ou l'écran", () => {
    const sansCommentaires = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    expect(sansCommentaires.match(/[À-ÿ]/g) ?? []).toEqual([]);
    const francais = /[éèêëàâçùûôîïœ]|\b(demande|modèles|aucun|écriture|libellé|paiement|catégorie|échéance)\b/i;
    expect(cles.filter((cle) => francais.test(CATALOGUE.en[cle]))).toEqual([]);
  });
  it("formate le montant sans changer le défaut français", () => {
    expect(fcfa(1250000)).toBe("1 250 000 FCFA");
    expect(fcfa(1250000, "en")).toBe("1,250,000 FCFA");
    expect(fcfa(-1250, "en")).toBe("−1,250 FCFA");
    expect(src).toContain("fcfa(r.amount, langue)");
  });
  it("traduit les commandes de chaque onglet et leurs noms accessibles", () => {
    expect(texteur("en")("demandes.champ.ligneDebit", { numero: 2 })).toBe("Debit on line 2");
    expect(texteur("en")("demandes.bibliotheque.filtrer")).toBe("Filter by category");
    expect(texteur("en")("demandes.tax.marquerPaye")).toBe("Mark paid");
    expect(src).toContain('libelleStatutDemande(r.status, langue)');
    expect(src).toContain('libelleStatutDemande("rejetee", langue)');
    expect(src).toContain('useFiltreUrl("categorie", ["all", ...CATEGORIES_MODELE], "all")');
  });
  it("traduit sans changer les identifiants d'onglets", () => {
    expect(texteur("en")("demandes.titre", { nom: "ACME" })).toBe("Requests & templates — ACME");
    expect(src).toContain('const ONGLETS: string[] = ["docs", "templates", "library", "tax", "client"]');
    expect(src).toContain('raisonSansDossier(langue)');
  });
});
