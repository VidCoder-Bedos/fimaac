import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CATALOGUE, type Cle } from "../i18n";
import { raisonListeCabinets, raisonPortefeuilleCabinet } from "../videEspaces";
import { getDB } from "../store";

const state = vi.hoisted(() => ({ detail: "", calls: 0 }));
vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return { ...actual, useState: (initial: unknown) => {
    if (state.detail && ++state.calls === 2 && initial === null) return [state.detail, () => {}];
    return actual.useState(initial);
  } };
});
vi.mock("../../components/Layout", () => ({ Page: ({ children }: { children: ReactNode }) => children }));
import { AdminCabinets } from "../../pages/AdminPages";

const source = readFileSync(resolve(__dirname, "../../pages/AdminPages.tsx"), "utf8") + readFileSync(resolve(__dirname, "../videEspaces.ts"), "utf8");
const keys = Object.keys(CATALOGUE.fr).filter((k) => k.startsWith("adminCabinets.")) as Cle[];

describe("P218 > cabinets administration bilingues", () => {
  it("couvre le catalogue, ses paramètres et les actions", () => {
    expect(keys).toHaveLength(43);
    for (const key of keys) {
      expect(source).toContain(`"${key}"`);
      const params = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
      expect(params(CATALOGUE.en[key]), key).toEqual(params(CATALOGUE.fr[key]));
      expect(CATALOGUE.en[key].trim()).toBeTruthy();
    }
    expect(source).toContain('toggleCabinetSuspension(cabinetId)');
    expect(source).toContain('touchesClavier(() => setDetail(c.id))');
    expect(source).toContain('db.users.some((u) => u.companyId === c.id)');
  });
  it("conserve les deux causes de liste vide et le portefeuille vide", () => {
    expect(raisonListeCabinets(3, 1, "x", "en")).toBeNull();
    expect(raisonListeCabinets(0, 0, "", "en")).toMatchObject({ titre: "No registered firms", reinitialiser: false });
    expect(raisonListeCabinets(3, 0, "  Atelier X  ", "en")).toMatchObject({ titre: "No firm matches “Atelier X”", reinitialiser: true });
    expect(raisonListeCabinets(3, 0, " ", "en")!.description).toContain("3 firm(s)");
    expect(raisonPortefeuilleCabinet("en").description).toContain("not on the platform");
    expect(raisonPortefeuilleCabinet().titre).toBe("Aucune entreprise dans ce cabinet");
  });
  it("rend liste, détail et vide dans les deux langues sans écrire", () => {
    const db = getDB(), langue = db.preferences.langue, orgs = db.organizations;
    const firm = orgs.find((o) => o.type === "cabinet")!;
    const before = JSON.stringify({ organizations: orgs, subscriptions: db.subscriptions, companies: db.companies });
    try {
      db.preferences.langue = "en";
      state.detail = "";
      const list = renderToStaticMarkup(createElement(AdminCabinets));
      expect(list).toContain("Client firms"); expect(list).toContain('aria-label="Search for a firm"'); expect(list).toContain(firm.name);
      state.detail = firm.id; state.calls = 0;
      const detail = renderToStaticMarkup(createElement(AdminCabinets));
      expect(detail).toContain("Firm branding"); expect(detail).toContain("All firms");
      expect(detail).toContain('aria-label="Firm portfolio — managed companies"');
      expect(detail).toContain("Subscription");
      state.detail = ""; db.organizations = orgs.filter((o) => o.type !== "cabinet");
      expect(renderToStaticMarkup(createElement(AdminCabinets))).toContain("No registered firms");
      db.organizations = orgs; db.preferences.langue = "fr";
      expect(renderToStaticMarkup(createElement(AdminCabinets))).toContain("Cabinets clients");
      state.detail = firm.id; state.calls = 0;
      expect(renderToStaticMarkup(createElement(AdminCabinets))).toContain("Branding du cabinet");
      expect(JSON.stringify({ organizations: db.organizations, subscriptions: db.subscriptions, companies: db.companies })).toBe(before);
    } finally { db.preferences.langue = langue; db.organizations = orgs; state.detail = ""; }
  });
});
