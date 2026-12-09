import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CATALOGUE, type Cle } from "../i18n";
import { buildFec } from "../fec";
import { presentationControleFec } from "../texteFec";
import { getDB } from "../store";
import type { Account, AuditLog, JournalEntry, ThirdParty } from "../types";

const state = vi.hoisted(() => ({ company: "" }));
vi.mock("../../components/Layout", () => ({ Page: ({ children }: { children: ReactNode }) => children, useCompanyScope: () => ({ id: state.company }) }));
vi.mock("../../components/PrintSheet", () => ({ default: () => null }));
vi.mock("../useOngletUrl", () => ({ useOngletUrl: () => ["fec", () => {}], useFiltreUrl: () => ["30-60-90", () => {}] }));
import { Reports } from "../../pages/Financials";

const src = readFileSync(resolve(__dirname, "../../pages/Financials.tsx"), "utf8");
const keys = Object.keys(CATALOGUE.fr).filter((k) => k.startsWith("fecEcran.")) as Cle[];
const journals = [{ id: "j1", code: "VE", type: "sales" }];
const accounts = [{ code: "411", label: "Clients" }, { code: "701", label: "Ventes" }] as Account[];
const tiers = [{ id: "t1", code: "CLI-01", name: "Tiers libre" }] as ThirdParty[];
const entry = (overrides: Partial<JournalEntry> = {}): JournalEntry => ({
  id: "e1", number: "FA-01", journalId: "j1", companyId: "c1", date: "2026-03-05", label: "Facture libre", reference: "REF-01", status: "validated",
  lines: [
    { id: "l1", accountId: "411", debit: 118000, credit: 0, thirdPartyId: "t1", label: "Client" },
    { id: "l2", accountId: "701", debit: 0, credit: 118000, thirdPartyId: null, label: "Vente" },
  ], attachmentDocIds: [], ...overrides,
} as unknown as JournalEntry);
const log = (date: string): AuditLog => ({ id: date, userId: "u1", organizationId: "org1", action: "LETTER", entity: "JournalEntryLine", entityId: "A", before: null, after: "2 ligne(s) lettrées : A", createdAt: date } as AuditLog);

describe("P214 > écran FEC bilingue sans modifier le fichier", () => {
  it("utilise les clés traduites avec les mêmes paramètres", () => {
    expect(keys).toHaveLength(24);
    for (const k of keys) {
      expect(src).toContain(`"${k}"`);
      const params = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
      expect(params(CATALOGUE.en[k]), k).toEqual(params(CATALOGUE.fr[k]));
      expect(CATALOGUE.en[k].trim()).toBeTruthy();
    }
  });
  it("traduit tous les contrôles produits dans les cas représentatifs sans réécrire le FEC", () => {
    const unbalanced = entry({ number: "FA-UNIQUE", lines: [{ id: "l1", accountId: "411", debit: 100, credit: 0, thirdPartyId: null, letter: "A", label: "Client" }] as JournalEntry["lines"] });
    const dated = entry({ validatedAt: "2026-03-06T00:00:00Z", lines: [{ id: "l1", accountId: "411", debit: 100, credit: 0, thirdPartyId: "t1", letter: "A", label: "Client" }, { id: "l2", accountId: "701", debit: 0, credit: 100, label: "Vente" }] as JournalEntry["lines"] });
    const reports = [
      buildFec([], journals, accounts),
      buildFec([entry(), entry({ id: "e2" })], journals, accounts, tiers),
      buildFec([unbalanced, entry({ id: "e3", number: "DRAFT", status: "draft" })], journals, accounts, tiers),
      buildFec([dated], journals, accounts, tiers, null, [log("2026-05-01T00:00:00Z")]),
      buildFec([dated], journals, accounts, tiers, null, [log("2026-05-01T00:00:00Z"), log("2026-05-02T00:00:00Z")]),
    ];
    for (const report of reports) {
      const before = JSON.stringify(report);
      expect(report.controls).toHaveLength(11);
      for (const c of report.controls) {
        const translated = presentationControleFec(c, "en");
        expect(translated.label, c.id).not.toBe(c.label);
        expect(translated.detail, `${c.id}: ${c.detail}`).not.toBe(c.detail);
        expect(translated.level).toBe(c.level); expect(translated.id).toBe(c.id);
        expect(presentationControleFec(c)).toEqual(c);
      }
      expect(JSON.stringify(report)).toBe(before);
    }
    const detail = reports[2].controls.find((c) => c.id === "ecritures")!;
    expect(presentationControleFec(detail, "en").detail).toContain("FA-UNIQUE (écart 100.00)");
    expect(reports[2].content).toContain("100.00");
    expect(reports[2].blockingCount).toBeGreaterThan(0);
    expect(presentationControleFec(reports[2].controls.find((c) => c.id === "validDate")!, "en").detail).toContain("1 without a trace");
    expect(presentationControleFec(reports[2].controls.find((c) => c.id === "auxiliaires")!, "en").detail).toContain("1 without an identified third party");
    expect(presentationControleFec(reports[4].controls.find((c) => c.id === "lettrage")!, "en").detail).toContain("1 without a date");
  });
  it("conserve les contrôles inconnus ou les détails non reconnus", () => {
    const unknown = { id: "nouveau", label: "Libellé libre", detail: "Détail libre", level: "warning" };
    expect(presentationControleFec(unknown, "en")).toEqual(unknown);
    const known = { id: "format", label: "Format des montants (point décimal, 2 décimales)", detail: "Détail inconnu", level: "warning" };
    expect(presentationControleFec(known, "en").detail).toBe("Détail inconnu");
    expect(presentationControleFec({ ...known, label: "Autre libellé" }, "en").label).toBe("Autre libellé");
  });
  it("rend les avertissements et la table en anglais, en gardant les données et l'export", () => {
    const db = getDB(); const old = { langue: db.preferences.langue, entries: db.entries, journals: db.journals, years: db.fiscalYears, tiers: db.tiers };
    state.company = db.companies[0].id;
    const e = entry({ companyId: state.company, lines: [{ id: "l1", accountId: "411", debit: 1000000, credit: 0, thirdPartyId: null, label: "Ligne libre" }] as JournalEntry["lines"] });
    try {
      db.preferences.langue = "en"; db.entries = [e]; db.journals = journals as typeof db.journals; db.tiers = [];
      db.fiscalYears = [{ id: "fy", companyId: state.company, label: "2026", startDate: "2026-01-01", endDate: "2026-12-31", status: "closed" } as typeof db.fiscalYears[number]];
      const before = JSON.stringify(e);
      const html = renderToStaticMarkup(createElement(Reports));
      expect(html).toContain('aria-label="FEC file financial year"');
      expect(html).toContain('aria-label="Preview of FEC file rows"');
      expect(html).toContain("(closed)"); expect(html).toContain("file must not be submitted as it stands");
      expect(html).toContain("1,000,000 FCFA"); expect(html).toContain("not fit for filing");
      expect(html).toContain("JournalCode|JournalLib|EcritureNum"); expect(html).toContain("Ligne libre");
      expect(JSON.stringify(e)).toBe(before);
      db.preferences.langue = "fr";
      const fr = renderToStaticMarkup(createElement(Reports));
      expect(fr).toContain("Fichier des Écritures Comptables"); expect(fr).toContain("ne doit pas être déposé");
    } finally { db.preferences.langue = old.langue; db.entries = old.entries; db.journals = old.journals; db.fiscalYears = old.years; db.tiers = old.tiers; }
    expect(src).toContain('exportFEC(entries, db.journals, db.accounts, company.name, tiers, fecScope, fecAudit)');
    expect(src).toContain('fec.header.join("|")');
  });
});
