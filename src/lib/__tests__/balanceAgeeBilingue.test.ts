import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CATALOGUE, type Cle } from "../i18n";
import { libellesTranches, seuilsTranches, TRANCHES_AGE } from "../ageBalance";
import { rapprocherBalanceAgee } from "../rapprochementAgee";
import { partitionnerEnCours } from "../encoursParTiers";
import { getDB } from "../store";
import type { JournalEntry, ThirdParty } from "../types";

const current = vi.hoisted(() => ({ company: "" }));
vi.mock("../../components/Layout", () => ({ Page: ({ children }: { children: ReactNode }) => children, useCompanyScope: () => ({ id: current.company }) }));
vi.mock("../../components/PrintSheet", () => ({ default: () => null }));
vi.mock("../useOngletUrl", () => ({ useOngletUrl: () => ["aged", () => {}], useFiltreUrl: () => ["15-30-45", () => {}] }));
import { Reports } from "../../pages/Financials";

const src = readFileSync(resolve(__dirname, "../../pages/Financials.tsx"), "utf8");
const keys = Object.keys(CATALOGUE.fr).filter((k) => k.startsWith("agee.")) as Cle[];
const tier = { id: "t1", companyId: "c1", code: "CLI-1", collective: "411", type: "customer", name: "Client Libre", paymentTerms: "comptant" } as ThirdParty;
const entry = { id: "e1", companyId: "c1", journalId: "j1", number: "FA-01", date: "2026-01-10", status: "validated", label: "Facture", lines: [
  { id: "l1", accountId: "411", debit: 300000, credit: 0, thirdPartyId: "t1", letter: "A" },
  { id: "l2", accountId: "401", debit: 200000, credit: 0, thirdPartyId: "t1", letter: null },
  { id: "l3", accountId: "411", debit: 50000, credit: 0, thirdPartyId: null, letter: null },
  { id: "l4", accountId: "411", debit: 1000000, credit: 0, thirdPartyId: "t1", letter: null },
], attachmentDocIds: [] } as unknown as JournalEntry;

describe("P213 > balance âgée bilingue", () => {
  it("garde toutes les clés et les paramètres", () => {
    expect(keys).toHaveLength(12);
    for (const key of keys) {
      expect(src).toContain(`"${key}"`);
      const params = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
      expect(params(CATALOGUE.en[key]), key).toEqual(params(CATALOGUE.fr[key]));
      expect(CATALOGUE.en[key].trim()).toBeTruthy();
    }
  });
  it("conserve les seuils et les exports avec français par défaut", () => {
    for (const grille of TRANCHES_AGE) {
      const s = seuilsTranches(grille.id);
      const fr = libellesTranches(s); const en = libellesTranches(s, "en");
      expect(fr).toHaveLength(5); expect(en).toHaveLength(5);
      expect(en[0]).toBe("Not yet due"); expect(en[4]).toBe(`+${s[2]} days`);
      expect(fr[0]).toBe("Non échu");
    }
    expect(src).toContain('exportAgedCSV(aged, `balance_agee_${company.name}_${tranchesId}.csv`, seuils)');
    expect(src).toContain('useFiltreUrl("tranches", TRANCHES_AGE.map((t) => t.id), "30-60-90")');
  });
  it("localise les trois verdicts sans altérer les chiffres ni inventer de cause", () => {
    for (const [a, c, n] of [[100, 100, 0], [100, 1500100, 3], [100, 1500100, 0]]) {
      const fr = rapprocherBalanceAgee(a, c, n); const en = rapprocherBalanceAgee(a, c, n, "en");
      expect(en.ecart).toBe(fr.ecart); expect(en.ok).toBe(fr.ok);
      expect(en.titre).not.toBe(fr.titre); expect(en.description).not.toBe(fr.description);
    }
    expect(rapprocherBalanceAgee(0, 1500000, 3, "en").titre).toBe("Difference of 1,500,000 FCFA");
    expect(rapprocherBalanceAgee(0, 5, 3, "en").description).toContain("3 collective-account line(s)");
    expect(rapprocherBalanceAgee(0, 5, 0, "en").description).toContain("No collective-account lines lack a third party");
  });
  it("localise les motifs de lettrage et imputation sans toucher à la partition", () => {
    const before = JSON.stringify({ entry, tier });
    const fr = partitionnerEnCours([entry], [tier], [{ id: "t1", total: 0 }]);
    const en = partitionnerEnCours([entry], [tier], [{ id: "t1", total: 0 }], undefined, "en");
    expect(en.sansTiers).toBe(fr.sansTiers); expect(en.parTiers[0].ecart).toBe(fr.parTiers[0].ecart);
    expect(en.parTiers[0].motifs).toHaveLength(2);
    expect(en.parTiers[0].motifs[0]).toContain("300,000 FCFA of matched lines");
    expect(en.parTiers[0].motifs[1]).toContain("account 401 instead of its collective account 411");
    expect(fr.parTiers[0].motifs[0]).toContain("lignes lettrées");
    expect(JSON.stringify({ entry, tier })).toBe(before);
  });
  it("rend les alertes, la grille et les noms accessibles en anglais", () => {
    const db = getDB(), old = { lang: db.preferences.langue, entries: db.entries, tiers: db.tiers };
    current.company = db.companies[0].id;
    const e = { ...entry, companyId: current.company }; const t = { ...tier, companyId: current.company };
    vi.useFakeTimers(); vi.setSystemTime(new Date("2026-04-20T00:00:00Z"));
    try {
      db.preferences.langue = "en"; db.entries = [e]; db.tiers = [t];
      const html = renderToStaticMarkup(createElement(Reports));
      expect(html).toContain('aria-label="Ageing intervals"');
      expect(html).toContain('aria-label="Aged balance by interval"');
      expect(html).toContain("15 / 30 / 45 days (frequent follow-ups)");
      expect(html).toContain("Not yet due"); expect(html).toContain("Difference of");
      expect(html).toContain("collective-account line(s) have no third party");
      expect(html).toContain("matched lines"); expect(html).toContain("Outside records:");
      db.preferences.langue = "fr";
      const fr = renderToStaticMarkup(createElement(Reports));
      expect(fr).toContain("Tranches de vieillissement"); expect(fr).toContain("Non échu");
      expect(fr).toContain("lignes lettrées");
    } finally { db.preferences.langue = old.lang; db.entries = old.entries; db.tiers = old.tiers; vi.useRealTimers(); }
  });
});
