import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CATALOGUE, type Cle } from "../i18n";
import { texteTarif } from "../texteTarifs";
import { DEFAULT_PLANS } from "../actions";
import { getDB } from "../store";

const state = vi.hoisted(() => ({ editing: false, calls: 0 }));
vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return { ...actual, useState: (initial: unknown) => {
    if (state.editing && ++state.calls === 1 && initial === null) return ["trial", () => {}];
    return actual.useState(initial);
  } };
});
vi.mock("../../components/Layout", () => ({ Page: ({ children }: { children: ReactNode }) => children }));
import { AdminBilling } from "../../pages/AdminPages";

const src = readFileSync(resolve(__dirname, "../../pages/AdminPages.tsx"), "utf8");
const keys = Object.keys(CATALOGUE.fr).filter((k) => k.startsWith("adminTarifs.")) as Cle[];

describe("P219 > tarifs et revenus bilingues", () => {
  it("couvre le catalogue et préserve calcul et actions", () => {
    expect(keys).toHaveLength(22);
    for (const key of keys) {
      expect(src).toContain(`"${key}"`);
      const params = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
      expect(params(CATALOGUE.en[key]), key).toEqual(params(CATALOGUE.fr[key]));
      expect(CATALOGUE.en[key].trim()).toBeTruthy();
    }
    expect(src).toContain('updatePlanPrice(planId as PlatformPlan["id"], v)');
    expect(src).toContain('publishAnnouncement(announce.title, announce.body, announce.audience)');
    expect(src).toContain('Math.round((rev / mrr) * 100)');
  });
  it("localise les descriptions connues sans altérer le catalogue ni les valeurs inconnues", () => {
    const avant = JSON.stringify(DEFAULT_PLANS);
    for (const p of DEFAULT_PLANS) for (const f of p.features) {
      expect(texteTarif(f)).toBe(f);
      expect(texteTarif(f, "en")).toBeTruthy();
    }
    expect(texteTarif("Essai", "en")).toBe("Trial");
    expect(texteTarif("Comptabilité + Fiscalité", "en")).toBe("Accounting + Tax");
    expect(texteTarif("Offre personnalisée", "en")).toBe("Offre personnalisée");
    expect(texteTarif("constructor", "en")).toBe("constructor");
    expect(JSON.stringify(DEFAULT_PLANS)).toBe(avant);
  });
  it("rend la page et la modification de prix en FR/EN sans écriture", () => {
    const db = getDB(), langue = db.preferences.langue;
    const avant = JSON.stringify({ subscriptions: db.subscriptions, invoices: db.invoices });
    try {
      db.preferences.langue = "en";
      state.editing = false;
      const en = renderToStaticMarkup(createElement(AdminBilling));
      expect(en).toContain("Pricing &amp; revenue"); expect(en).toContain("Issued invoices");
      expect(en).toContain("Unlimited companies"); expect(en).toContain("Trial");
      expect(en).toContain("Edit price");
      state.editing = true; state.calls = 0;
      const edit = renderToStaticMarkup(createElement(AdminBilling));
      expect(edit).toContain('aria-label="Monthly price for the Trial plan"');
      expect(edit).toContain("Cancel");
      state.editing = false; db.preferences.langue = "fr";
      const fr = renderToStaticMarkup(createElement(AdminBilling));
      expect(fr).toContain("Tarifs &amp; revenus"); expect(fr).toContain("Entreprises illimitées");
      expect(JSON.stringify({ subscriptions: db.subscriptions, invoices: db.invoices })).toBe(avant);
    } finally { db.preferences.langue = langue; state.editing = false; }
  });
});
