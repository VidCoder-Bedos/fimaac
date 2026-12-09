import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import StatementsPrint from "../../components/StatementsPrint";
import { buildStatements } from "../liasse";
import { CATALOGUE, type Cle } from "../i18n";
import type { Company } from "../types";

const source = readFileSync(resolve(__dirname, "../../components/StatementsPrint.tsx"), "utf8");
const page = readFileSync(resolve(__dirname, "../../pages/Financials.tsx"), "utf8");
const cles = Object.keys(CATALOGUE.fr).filter((cle) => cle.startsWith("statementsPrint.")) as Cle[];
const company = { name: "Exemple SA", legalForm: "SA", nif: "123", rccm: "456", city: "Lomé" } as Company;
const statement = buildStatements([{ code: "521", label: "Banque", debit: 1234567, credit: 0 }]);
const checks = [{ ok: false, label: "Total Actif = Total Passif" }, { ok: false, label: "Diagnostic tiers" }];

describe("P210 > impression des états financiers bilingue", () => {
  it("garantit l'usage, la parité et les paramètres des clés", () => {
    expect(cles).toHaveLength(12);
    for (const cle of cles) {
      expect(source).toContain(`"${cle}"`);
      const params = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
      expect(params(CATALOGUE.en[cle]), cle).toEqual(params(CATALOGUE.fr[cle]));
      expect(CATALOGUE.en[cle].trim()).toBeTruthy();
    }
    expect(page).toContain('<StatementsPrint langue={db.preferences.langue}');
    expect((source.match(/<PrintLine langue=\{langue\}/g) ?? []).length).toBe(27);
  });
  it("traduit le rendu réel, les contrôles et les trois noms de tableaux", () => {
    const avant = JSON.stringify({ statement, checks });
    const html = renderToStaticMarkup(createElement(StatementsPrint, { company, stmt: statement, checks, langue: "en" }));
    expect(html).toContain('aria-label="Balance sheet — assets"');
    expect(html).toContain('aria-label="Balance sheet — liabilities and equity"');
    expect(html).toContain('aria-label="Income statement"');
    expect(html).toContain("1,234,567 FCFA");
    expect(html).toContain("document not publishable as it stands");
    expect(html).toContain("Total assets = total liabilities and equity");
    expect(html).toContain("Diagnostic tiers");
    expect(html).toContain("working document"); expect(html).toContain("reference only");
    expect(JSON.stringify({ statement, checks })).toBe(avant);
  });
  it("garde le français par défaut et la condition d'équilibre", () => {
    const balanced = buildStatements([]);
    const fr = renderToStaticMarkup(createElement(StatementsPrint, { company, stmt: balanced }));
    expect(fr).toContain("actif = passif (écart nul).");
    expect(fr).toContain("document de travail");
    expect(fr).not.toContain("reference only");
    const en = renderToStaticMarkup(createElement(StatementsPrint, { company, stmt: balanced, langue: "en" }));
    expect(en).toContain("assets = liabilities and equity (zero difference).");
    expect(en).toContain("all accounts are assigned to an item");
  });
});
