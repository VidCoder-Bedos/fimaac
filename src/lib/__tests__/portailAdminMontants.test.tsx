import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { financialSummary } from "../accounting";
import { fcfa } from "../format";
import { getDB } from "../store";

const auth = vi.hoisted(() => ({ userId: "" }));
vi.mock("../auth", async () => {
  const { getDB } = await import("../store");
  return { useAuth: () => ({ user: getDB().users.find((u) => u.id === auth.userId) }) };
});
vi.mock("../../components/Layout", () => ({ Page: ({ children }: { children: ReactNode }) => children }));
import { PortalHome, PortalStatements } from "../../pages/Portal";
import { AdminBilling, AdminOverview } from "../../pages/AdminPages";

const render = (child: ReactNode) => renderToStaticMarkup(createElement(MemoryRouter, null, child));

describe("Cohérence des espaces client et administration", () => {
  it("affiche le prénom sans main et les états clients en FCFA complets", () => {
    const db = getDB(), langue = db.preferences.langue;
    const user = db.users.find((u) => u.userType === "client" && db.companies.some((c) => c.id === u.companyId))!;
    expect(user).toBeDefined(); auth.userId = user.id;
    const avant = JSON.stringify(db.entries);
    try {
      db.preferences.langue = "fr";
      const accueil = render(createElement(PortalHome));
      expect(accueil).toContain(user.firstName); expect(accueil).not.toContain("👋");
      const result = financialSummary(db.entries.filter((e) => e.companyId === user.companyId));
      const etats = render(createElement(PortalStatements));
      for (const n of [result.produits, result.charges, result.resultat, result.tresorerie]) expect(etats).toContain(fcfa(n));
      db.preferences.langue = "en";
      expect(render(createElement(PortalStatements))).toContain(fcfa(result.produits, "en"));
      expect(JSON.stringify(db.entries)).toBe(avant);
    } finally { db.preferences.langue = langue; }
  });
  it("affiche le revenu mensuel et annuel de l'administration sans abréviation", () => {
    const db = getDB(), langue = db.preferences.langue, subs = db.subscriptions;
    const admin = db.users.find((u) => u.role === "super_admin")!; auth.userId = admin.id;
    try {
      db.preferences.langue = "fr";
      db.subscriptions = subs.map((s, i) => ({ ...s, monthlyAmount: i === 0 ? 1_234_567 : 0 }));
      expect(db.subscriptions.length).toBeGreaterThan(0);
      const billing = render(createElement(AdminBilling));
      expect(billing).toContain("1 234 567 FCFA"); expect(billing).toContain("14 814 804 FCFA");
      expect(render(createElement(AdminOverview))).toContain("1 234 567 FCFA");
      db.preferences.langue = "en";
      expect(render(createElement(AdminBilling))).toContain("14,814,804 FCFA");
    } finally { db.preferences.langue = langue; db.subscriptions = subs; }
  });
  it("garde les dispositions partagées et les routes des deux espaces", () => {
    const layout = readFileSync(resolve(__dirname, "../../components/AppLayout.tsx"), "utf8");
    const app = readFileSync(resolve(__dirname, "../../App.tsx"), "utf8");
    const portal = readFileSync(resolve(__dirname, "../../pages/Portal.tsx"), "utf8");
    const admin = readFileSync(resolve(__dirname, "../../pages/AdminPages.tsx"), "utf8");
    expect(layout).toContain("<Shell nav={PORTAL_NAV}"); expect(layout).toContain("<Shell nav={ADMIN_NAV}");
    expect(app).toContain('path="/admin"'); expect(app).toContain('u.role === "super_admin"');
    expect(app).toContain('path="/portail"'); expect(app).toContain('u.userType === "client"');
    expect(portal).not.toContain("fcfaCompact"); expect(admin).not.toContain("fcfaCompact");
  });
});
