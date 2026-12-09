import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CATALOGUE, type Cle } from "../i18n";
import { fcfaCompact } from "../format";
import { getDB } from "../store";
import type { JournalEntry, ThirdParty } from "../types";

const current = vi.hoisted(() => ({ tab: "apercu", company: "" }));
vi.mock("../../components/Layout", () => ({ Page: ({ children }: { children: ReactNode }) => children, useCompanyScope: () => ({ id: current.company }) }));
vi.mock("../../components/PrintSheet", () => ({ default: () => null }));
vi.mock("../useOngletUrl", () => ({ useOngletUrl: () => [current.tab, () => {}], useFiltreUrl: () => ["30-60-90", () => {}] }));
import { Reports } from "../../pages/Financials";

const full = readFileSync(resolve(__dirname, "../../pages/Financials.tsx"), "utf8");
const src = full.slice(full.indexOf("export function Reports()"), full.indexOf("\nexport function Compliance()"));
const keys = Object.keys(CATALOGUE.fr).filter((k) => k.startsWith("editions.")) as Cle[];

describe("P212 > éditions : aperçu, auxiliaire et échéancier", () => {
  it("garde la parité des clés et des paramètres", () => {
    expect(keys).toHaveLength(37);
    for (const k of keys) {
      expect(src).toContain(`"${k}"`);
      const params = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
      expect(params(CATALOGUE.en[k]), k).toEqual(params(CATALOGUE.fr[k]));
      expect(CATALOGUE.en[k].trim()).toBeTruthy();
    }
    expect(fcfaCompact(1_250_000_000)).toBe("1.25 Md");
    expect(fcfaCompact(1_250_000_000, "en")).toBe("1.25 B");
  });
  it("rend les trois onglets sans changer les données ni les exports", () => {
    const db = getDB(); const old = { lang: db.preferences.langue, entries: db.entries, tiers: db.tiers };
    current.company = db.companies[0].id;
    const tier = { id: "test-tier", organizationId: "org-1", companyId: current.company, code: "CLI-1", collective: "411", type: "customer", name: "Client Libre", city: "Lomé", nif: "", contact: "", phone: "", country: "TG", paymentTerms: "comptant", creditLimit: 0, createdAt: "2026-01-01" } as ThirdParty;
    const entry = { id: "e1", companyId: current.company, fiscalYearId: "fy1", periodId: "p1", journalId: "j1", number: "FA-01", date: "2026-01-10", reference: "", label: "Vente libre", sourceDocumentId: null, authorId: "u1", validatorId: null, status: "validated", lines: [{ id: "l1", accountId: "411", label: "Vente libre", debit: 1234567, credit: 0, taxCode: null, thirdPartyId: tier.id, analytic: null, letter: null }], attachmentDocIds: [], createdAt: "2026-01-10", updatedAt: "2026-01-10" } as JournalEntry;
    vi.useFakeTimers(); vi.setSystemTime(new Date("2026-04-20T00:00:00Z"));
    try {
      db.preferences.langue = "en"; db.entries = [entry]; db.tiers = [tier];
      const before = JSON.stringify({ entry, tier });
      current.tab = "apercu"; let html = renderToStaticMarkup(createElement(Reports));
      expect(html).toContain("General trial balance"); expect(html).toContain("All accounts");
      expect(html).toContain("Payment schedule"); expect(html).toContain("FEC export");
      current.tab = "aux"; html = renderToStaticMarkup(createElement(Reports));
      expect(html).toContain('aria-label="Auxiliary ledger by third party"');
      expect(html).toContain("Client Libre"); expect(html).toContain("1,234,567 FCFA");
      current.tab = "eche"; html = renderToStaticMarkup(createElement(Reports));
      expect(html).toContain('aria-label="Customer payment schedule"');
      expect(html).toContain("Overdue"); expect(html).toContain("FA-01"); expect(html).toContain("Nothing payable");
      expect(JSON.stringify({ entry, tier })).toBe(before);
      db.preferences.langue = "fr"; html = renderToStaticMarkup(createElement(Reports));
      expect(html).toContain("À recevoir (clients)"); expect(html).toContain("Retard"); expect(html).toContain("1 234 567 FCFA");
    } finally { db.preferences.langue = old.lang; db.entries = old.entries; db.tiers = old.tiers; current.tab = "apercu"; vi.useRealTimers(); }
    expect(src).toContain('[["Compte", "Libellé", "Débit", "Crédit", "Solde D", "Solde C"]');
    expect(src).toContain('exportEcheancierCSV(aPayer, `echeancier_payer_${company.name}.csv`)');
    expect(full).toContain('["apercu", "aux", "aged", "eche", "fec"]');
    expect(src).toContain('e.type === "supplier"');
    expect(src).toContain('e.type === "customer"');
  });
});
