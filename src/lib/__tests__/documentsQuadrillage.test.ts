import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const layout = readFileSync(resolve(__dirname, "../../components/AppLayout.tsx"), "utf8");
const css = readFileSync(resolve(__dirname, "../../index.css"), "utf8");

describe("Quadrillage des espaces", () => {
  it("reste commun aux pages, décoratif et non interactif", () => {
    expect(layout).toContain('<div aria-hidden="true" className="workspace-grid" />');
    expect(layout).toContain('<motion.div className="relative z-10" key={location.pathname}');
    expect(layout).toContain('<Shell nav={WORKSPACE_NAV}');
    expect(layout).toContain('<Shell nav={PORTAL_NAV}');
    expect(layout).toContain('<Shell nav={ADMIN_NAV}');
    const rule = css.match(/\.workspace-grid\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(rule).toContain("pointer-events: none");
    expect(rule).toContain("mask-image: linear-gradient");
    expect(rule).toContain("36px 36px");
    expect(css).toMatch(/@media print\s*\{\s*\.workspace-grid\s*\{\s*display:\s*none/);
  });
});
