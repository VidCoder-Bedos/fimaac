import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { fcfa } from "../format";
import { getDB } from "../store";
import { computeDashboard } from "../analytics";
import { companiesForUser } from "../scope";
import { AreaTrend, GroupedBars, HBars, ScatterPlot, StackedComposition, Waterfall } from "../../components/charts";

vi.mock("../auth", async () => {
  const { getDB } = await import("../store");
  return { useAuth: () => ({ user: getDB().users.find((u) => u.role === "super_admin") ?? getDB().users[0] }) };
});
vi.mock("../../components/Layout", () => ({ Page: ({ children }: { children: ReactNode }) => children }));
import Dashboard from "../../pages/Dashboard";

const render = (child: ReactNode) => renderToStaticMarkup(createElement(MemoryRouter, null, child));

describe("Tableau de bord : montants complets", () => {
  it("affiche les quatre indicateurs complets et le prénom sans émoticône", () => {
    const db = getDB(); const user = db.users.find((u) => u.role === "super_admin") ?? db.users[0];
    const data = computeDashboard(db, null, companiesForUser(db, user).map((c) => c.id));
    const before = JSON.stringify({ entries: db.entries, companies: db.companies });
    const html = render(createElement(Dashboard));
    expect(html).toContain(`Bonjour, ${user.firstName}`);
    expect(html).not.toContain("👋");
    for (const amount of [data.summary.ca, data.summary.resultat, data.summary.tresorerie, data.summary.charges]) {
      expect(html).toContain(fcfa(amount));
    }
    expect(JSON.stringify({ entries: db.entries, companies: db.companies })).toBe(before);
    const source = readFileSync(resolve(__dirname, "../../pages/Dashboard.tsx"), "utf8");
    expect(source).not.toContain("fcfaCompact"); expect(source).not.toContain("fmtMoney");
  });
  it("affiche des valeurs entières signées sans suffixes abrégés", () => {
    expect(fcfa(1_250_432_100)).toBe("1 250 432 100 FCFA");
    expect(fcfa(-12_345)).toBe("−12 345 FCFA"); expect(fcfa(0)).toBe("0 FCFA");
    const bars = render(createElement(HBars, { items: [{ label: "Client", value: 1_250_432 }], formatter: fcfa }));
    expect(bars).toContain("1 250 432 FCFA");
    const comp = render(createElement(StackedComposition, { segments: [{ label: "Charges", value: 12345, color: "red" }], formatter: fcfa }));
    expect(comp).toContain('title="Charges : 12 345 FCFA"');
  });
  it("garde les montants complets dans les graphiques et détails du pont", () => {
    const series = [{ name: "CA", data: [1_234_567], color: "red" }];
    const area = render(createElement(AreaTrend, { series, labels: ["Jan"], yFormat: fcfa, axisPadding: 150 }));
    expect(area).toContain("1 234 567 FCFA");
    const groups = render(createElement(GroupedBars, { series, labels: ["Jan"], yFormat: fcfa, axisPadding: 150 }));
    expect(groups).toContain("1 234 567 FCFA");
    const scatter = render(createElement(ScatterPlot, { points: [{ label: "A", x: 1234567, y: -12345 }], xLabel: "CA", yLabel: "Résultat", formatter: fcfa, axisPadding: 150 }));
    expect(scatter).toContain("1 234 567 FCFA"); expect(scatter).toContain("−12 345 FCFA");
    const waterfall = render(createElement(Waterfall, { steps: [{ label: "CA", value: 1234567, type: "start" }, { label: "Charge", value: -12345, type: "minus" }, { label: "Total", value: 0, type: "total" }], formatter: fcfa, axisPadding: 150, detailValues: true }));
    expect(waterfall).toContain("1 234 567 FCFA"); expect(waterfall).toContain("−12 345 FCFA"); expect(waterfall).toContain("1 222 222 FCFA");
  });
});
