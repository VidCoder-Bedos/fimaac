import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CATALOGUE, type Cle } from "../i18n";
import { computeRatios } from "../accounting";
import { presentationManqueEtats, presentationRatioEtats } from "../texteEtats";
import { getDB } from "../store";

const current = vi.hoisted(() => ({ tab: "result", company: "" }));
vi.mock("../../components/Layout", () => ({ Page: ({ children }: { children: ReactNode }) => children, useCompanyScope: () => ({ id: current.company }) }));
vi.mock("../../components/PrintSheet", () => ({ default: () => null }));
vi.mock("../useOngletUrl", () => ({ useOngletUrl: () => [current.tab, () => {}], useFiltreUrl: () => ["30-60-90", () => {}] }));
import { Financials } from "../../pages/Financials";

const full = readFileSync(resolve(__dirname, "../../pages/Financials.tsx"), "utf8");
const src = full.slice(full.indexOf("export function Financials()"), full.indexOf("\nfunction Mini("));
const helper = readFileSync(resolve(__dirname, "../texteEtats.ts"), "utf8");
const keys = Object.keys(CATALOGUE.fr).filter((k) => k.startsWith("etats.")) as Cle[];

describe("P211 > les états financiers suivent la langue", () => {
  it("traduit toutes les clés et garde leurs paramètres", () => {
    expect(keys.length).toBeGreaterThanOrEqual(60);
    for (const k of keys) {
      expect(src + helper).toContain(`"${k}"`);
      const params = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
      expect(params(CATALOGUE.en[k]), k).toEqual(params(CATALOGUE.fr[k]));
      expect(CATALOGUE.en[k].trim()).toBeTruthy();
    }
    const sansCommentaires = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    expect(sansCommentaires.match(/[À-ÿ]/g) ?? []).toEqual([]);
  });
  it("traduit les six ratios sans altérer calculs, clés ou couleurs", () => {
    const ratios = computeRatios({ produits: 200, ca: 100, charges: 100, resultat: -10, tresorerie: 10, creances: -5, dettes: 30, immobilisations: 0, capitaux: 100 });
    expect(ratios).toHaveLength(6);
    for (const r of ratios) {
      const translated = presentationRatioEtats(r, "en");
      expect(translated.label, r.key).not.toBe(r.label);
      expect(translated.desc, r.key).not.toBe(r.desc);
      expect(translated.raw).toBe(r.raw); expect(translated.tone).toBe(r.tone);
      expect(presentationRatioEtats(r)).toEqual(r);
    }
    expect(presentationRatioEtats(ratios.find((r) => r.key === "delaiCli")!, "en").value).toBe("-18 days");
    const unknown = { ...ratios[0], key: "unknown" };
    expect(presentationRatioEtats(unknown, "en")).toEqual(unknown);
  });
  it("conserve le prérequis exact et son lien, y compris les détails inconnus", () => {
    const base = { message: "source", cta: "Ouvrir l'exercice", href: "/app/comptabilite", step: { id: "exercice", hint: "3 exercice(s), tous clôturés" } };
    const en = presentationManqueEtats(base, "en");
    expect(en.message).toContain("3 financial year(s), all closed"); expect(en.href).toBe(base.href);
    expect(en.cta).toBe("Open the financial year"); expect(presentationManqueEtats(base)).toEqual(base);
    const entreprise = { ...base, cta: "Créer ou compléter l'entreprise", step: { id: "entreprise", hint: "NIF manquant pour ACME SA" } };
    expect(presentationManqueEtats(entreprise, "en").message).toContain("ACME SA");
    const ecritures = { ...base, cta: "Saisir ou importer les écritures", step: { id: "ecritures", hint: "Aucune écriture" } };
    expect(presentationManqueEtats(ecritures, "en").message).toContain("no entries");
    const inconnu = { ...base, step: { ...base.step, hint: "Diagnostic inédit" } };
    expect(presentationManqueEtats(inconnu, "en")).toEqual(inconnu);
  });
  it("rend les quatre onglets en anglais et conserve leurs codes et opérations", () => {
    const db = getDB(); const langue = db.preferences.langue;
    expect(db.companies.length).toBeGreaterThan(0);
    current.company = db.companies[0].id;
    try {
      db.preferences.langue = "en";
      current.tab = "result";
      let html = renderToStaticMarkup(createElement(Financials));
      expect(html).toContain("Income statement (summary)"); expect(html).toContain("Net margin");
      expect(html).toContain("no official API connected");
      current.tab = "bilan"; html = renderToStaticMarkup(createElement(Financials));
      expect(html).toContain("LIABILITIES AND EQUITY"); expect(html).toContain("TOTAL ASSETS");
      current.tab = "closing"; html = renderToStaticMarkup(createElement(Financials));
      expect(html).toContain("Journal checks"); expect(html).toContain("Blocking");
      current.tab = "regul"; html = renderToStaticMarkup(createElement(Financials));
      expect(html).toContain("Prepaid expenses (476)"); expect(html).toContain('value="CCA"');
      expect(html).toContain("generates an entry (draft)");
      db.preferences.langue = "fr"; html = renderToStaticMarkup(createElement(Financials));
      expect(html).toContain("Charges constatées d&#x27;avance (476)");
    } finally { db.preferences.langue = langue; current.tab = "result"; }
    expect(src).toContain('postRegularisation(company.id, { type: reg.type, account: reg.account');
    expect(src).toContain('stmt.nonMappes.length === 0');
    expect(full).toContain('["result", "bilan", "regul", "closing"]');
  });
});
