import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const layout = readFileSync(resolve(__dirname, "../../components/AppLayout.tsx"), "utf8");
const landing = readFileSync(resolve(__dirname, "../../pages/Landing.tsx"), "utf8");
const auth = readFileSync(resolve(__dirname, "../../pages/Auth.tsx"), "utf8");
const extractor = readFileSync(resolve(__dirname, "../../pages/WorkbookExtractor.tsx"), "utf8");
const app = readFileSync(resolve(__dirname, "../../App.tsx"), "utf8");
const css = readFileSync(resolve(__dirname, "../../index.css"), "utf8");

describe("Quadrillage des espaces", () => {
  it("reste commun aux pages, décoratif et non interactif", () => {
    for (const source of [layout, landing, auth, extractor, app]) {
      expect(source).toContain('<div aria-hidden="true" className="workspace-grid" />');
    }
    expect(auth).toContain('className="workspace-grid workspace-grid-on-dark"');
    expect(layout).toContain('<motion.div className="relative z-10" key={location.pathname}');
    expect(layout).toContain('<Shell nav={WORKSPACE_NAV}');
    expect(layout).toContain('<Shell nav={PORTAL_NAV}');
    expect(layout).toContain('<Shell nav={ADMIN_NAV}');
    const rule = css.match(/\.workspace-grid\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(rule).toContain("pointer-events: none");
    expect(rule).toContain("mask-image: linear-gradient");
    expect(rule).toContain("36px 36px");
    expect(rule).toContain("linear-gradient(to right, transparent, #000 12%, #000 88%, transparent)");
    expect(rule).toContain("linear-gradient(to bottom, transparent, #000 7%, #000 88%, transparent)");
    expect(rule).toContain("mask-composite: intersect");
    expect(rule).toContain("rgba(100, 116, 180, 0.045)");
    expect(css).toMatch(/@media print\s*\{\s*\.workspace-grid\s*\{\s*display:\s*none/);
  });
});
