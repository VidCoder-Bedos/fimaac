import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CATALOGUE, type Cle } from "../i18n";
import { getDB } from "../store";

vi.mock("../../components/Layout", () => ({ Page: ({ children }: { children: ReactNode }) => children }));
import { AdminOverview } from "../../pages/AdminPages";

const src = readFileSync(resolve(__dirname, "../../pages/AdminPages.tsx"), "utf8");
const keys = Object.keys(CATALOGUE.fr).filter((k) => k.startsWith("adminVue.")) as Cle[];

describe("P216 > vue d'ensemble de l'administration bilingue", () => {
  it("couvre le catalogue et conserve les paramètres", () => {
    expect(keys).toHaveLength(21);
    for (const key of keys) {
      expect(src).toContain(`"${key}"`);
      const params = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
      expect(params(CATALOGUE.en[key]), key).toEqual(params(CATALOGUE.fr[key]));
      expect(CATALOGUE.en[key].trim()).toBeTruthy();
    }
    expect(src).toContain('window.location.hash = "#/admin/cabinets"');
    expect(src).toContain('setPlatformLogo(url); else setCabinetLogo(orgId, url)');
    expect(src).toContain('st.sub?.status === "past_due"');
  });
  it("rend les informations, le logo accessible et les données de cabinet dans les deux langues sans écrire", () => {
    const db = getDB(); const langue = db.preferences.langue;
    const snapshot = JSON.stringify({ organizations: db.organizations, subscriptions: db.subscriptions, logs: db.auditLogs });
    try {
      db.preferences.langue = "en";
      const en = renderToStaticMarkup(createElement(AdminOverview));
      expect(en).toContain("Platform administration");
      expect(en).toContain("Managed companies");
      expect(en).toContain('aria-label="Choose a logo"');
      expect(en).toContain("Recent firms");
      expect(en).toContain(db.organizations.find((o) => o.type === "cabinet")!.name);
      expect(en).toContain(`${db.companies.length}`);
      db.preferences.langue = "fr";
      const fr = renderToStaticMarkup(createElement(AdminOverview));
      expect(fr).toContain("Administration plateforme");
      expect(fr).toContain("Entreprises gérées");
      expect(fr).toContain('aria-label="Choisir un logo"');
      expect(fr).toContain("Cabinets récents");
      expect(JSON.stringify({ organizations: db.organizations, subscriptions: db.subscriptions, logs: db.auditLogs })).toBe(snapshot);
    } finally { db.preferences.langue = langue; }
  });
});
