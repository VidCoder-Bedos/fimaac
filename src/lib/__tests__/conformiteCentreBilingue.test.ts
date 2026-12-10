import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CATALOGUE, type Cle } from "../i18n";
import { presentationControleCroise } from "../texteControlesCroises";
import { runCrossChecks } from "../crossCheck";
import { getDB } from "../store";
import type { JournalEntry } from "../types";

const state = vi.hoisted(() => ({ company: "" }));
vi.mock("react-router-dom", () => ({ useNavigate: () => () => {} }));
vi.mock("../../components/Layout", () => ({ Page: ({ children }: { children: ReactNode }) => children, useCompanyScope: () => ({ id: state.company, set: () => {} }) }));
vi.mock("../../components/PrintSheet", () => ({ default: () => null }));
import { Compliance } from "../../pages/Financials";

const src = readFileSync(resolve(__dirname, "../../pages/Financials.tsx"), "utf8");
const keys = Object.keys(CATALOGUE.fr).filter((k) => k.startsWith("conformiteCentre.")) as Cle[];

describe("P215 > centre de conformité bilingue", () => {
  it("traduit les libellés et conserve les paramètres", () => {
    expect(keys.length).toBe(41);
    for (const key of keys) {
      expect(src).toContain(`"${key}"`);
      const params = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
      expect(params(CATALOGUE.en[key]), key).toEqual(params(CATALOGUE.fr[key]));
      expect(CATALOGUE.en[key].trim()).toBeTruthy();
    }
    expect(src).toContain('navigate("/app/fiscalite?onglet=controles")');
    expect(src).toContain('onClick={() => resolveCompliance(i.id)}');
    expect(src).toContain('cross.overallStatus === "critical"');
  });
  it("traduit les contrôles croisés connus sans changer valeurs ou gravité", () => {
    const db = getDB(); const company = db.companies[0];
    const data = { entries: db.entries.filter((e) => e.companyId === company.id), employees: db.employees.filter((e) => e.companyId === company.id), bankTransactions: [{ reconciled: false, amount: 100 }], fixedAssets: [{ cost: 1000, residualValue: 0, usefulLifeYears: 2 }], declaredCNSS: 99 };
    const result = runCrossChecks(data); const avant = JSON.stringify(result);
    for (const c of result.checks) {
      const en = presentationControleCroise(c, "en");
      expect(en.moduleName, c.moduleName).not.toBe(c.moduleName);
      expect(en.detail, c.moduleName).not.toBe(c.detail);
      expect(en.valueA).toBe(c.valueA); expect(en.valueB).toBe(c.valueB); expect(en.ecart).toBe(c.ecart); expect(en.level).toBe(c.level);
      expect(presentationControleCroise(c)).toEqual(c);
    }
    const banque = result.checks.find((c) => c.moduleName === "Banque")!;
    expect(presentationControleCroise(banque, "en").detail).toBe("1 unreconciled transaction(s) out of 1");
    expect(JSON.stringify(result)).toBe(avant);
    const libre = { moduleName: "Nouveau", detail: "Texte fourni", ecart: 5 };
    expect(presentationControleCroise(libre, "en")).toEqual(libre);
    const inattendu = { moduleName: "Banque", detail: "Diagnostic externe", ecart: 5 };
    expect(presentationControleCroise(inattendu, "en").detail).toBe("Diagnostic externe");
  });
  it("traduit les trois anomalies TVA connues et conserve leurs chiffres", () => {
    for (const [detail, fragment] of [
      ["Écart de 1 234 FCFA entre le CA comptable et le CA TVA théorique.", "1 234 FCFA"],
      ["TVA collectée négative — vérifiez les imputations au compte 443.", "account 443"],
      ["Crédit de TVA de 2 345 FCFA — reportable.", "2 345 FCFA"],
    ]) {
      const en = presentationControleCroise({ moduleName: "TVA", detail }, "en");
      expect(en.detail).toContain(fragment); expect(en.detail).not.toBe(detail);
    }
  });
  it("rend les tableaux et gravités en anglais, tout en gardant les contenus libres", () => {
    const db = getDB(), langue = db.preferences.langue, entries = db.entries;
    state.company = db.companies[0].id;
    const broken = { ...db.entries.find((e) => e.companyId === state.company)!, id: "broken", lines: [{ id: "broken-line", accountId: "601", debit: 1500000, credit: 0, label: "Contenu libre", taxCode: null, thirdPartyId: null, analytic: null }] } as JournalEntry;
    try {
      db.preferences.langue = "en"; db.entries = [...entries, broken];
      const before = JSON.stringify(db.complianceIssues);
      const html = renderToStaticMarkup(createElement(Compliance));
      expect(html).toContain("Compliance centre"); expect(html).toContain('aria-label="Tax checks — firm view"');
      expect(html).toContain('aria-label="Cross-module checks"'); expect(html).toContain("Trial balance");
      expect(html).toContain("Critical");
      expect(html).toContain("some diagnostics may remain in their original language");
      expect(JSON.stringify(db.complianceIssues)).toBe(before);
      db.preferences.langue = "fr";
      const fr = renderToStaticMarkup(createElement(Compliance));
      expect(fr).toContain("Centre de conformité"); expect(fr).toContain("Contrôles croisés entre modules");
      expect(fr).not.toContain("some diagnostics may remain");
    } finally { db.preferences.langue = langue; db.entries = entries; }
  });
});
