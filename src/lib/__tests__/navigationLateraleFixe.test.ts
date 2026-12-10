import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const layout = readFileSync(resolve(__dirname, "../../components/AppLayout.tsx"), "utf8");
const css = readFileSync(resolve(__dirname, "../../index.css"), "utf8");
const shell = layout.slice(layout.indexOf("function Shell("), layout.indexOf("function pageTitleFromNav("));
const sidebar = layout.slice(layout.indexOf("function Sidebar("), layout.indexOf("function NavBtn("));

describe("Navigation latérale indépendante de la page", () => {
  it("réserve l'espace du menu fixe sur grand écran sans occuper l'impression", () => {
    expect(shell).toContain('aria-hidden="true" className="no-print hidden w-64 shrink-0 lg:block"');
    expect(shell).toContain('<aside className="fixed inset-y-0 left-0 z-30 hidden w-64');
    expect(shell).toContain('backdrop-blur-2xl lg:flex"');
    expect(css).toMatch(/@media print\s*\{[^}]*\.no-print[^}]*aside[^}]*display:\s*none\s*!important/s);
  });
  it("permet à une longue liste de défiler sans emporter le logo ou le bas du menu", () => {
    expect(sidebar).toContain('min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain');
    expect(shell).toContain('className="relative z-10 shrink-0"><Brand');
    expect(shell).toContain('className="relative z-10 shrink-0 border-t');
  });
  it("garde le tiroir mobile, ses fermetures et le défilement normal de la page", () => {
    expect(shell).toContain('fixed inset-y-0 left-0 z-50 flex w-72 max-w-full');
    expect(shell).toContain('if (e.key === "Escape") setMobileOpen(false)');
    expect(shell).toContain('setMobileOpen(false); }, [location.pathname]');
    expect(shell).toContain('<main className="relative z-10 flex-1 overflow-x-hidden');
    expect(layout).toContain('<Shell nav={WORKSPACE_NAV}');
    expect(layout).toContain('<Shell nav={PORTAL_NAV}');
    expect(layout).toContain('<Shell nav={ADMIN_NAV}');
  });
});
