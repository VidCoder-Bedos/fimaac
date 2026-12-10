import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const page = readFileSync(resolve(__dirname, "../../pages/Documents.tsx"), "utf8");
const css = readFileSync(resolve(__dirname, "../../index.css"), "utf8");

describe("Fond de l'espace Documents", () => {
  it("reste décoratif, dégradé et non interactif", () => {
    expect(page).toContain('className="documents-grid"');
    const rule = css.match(/\.documents-grid::before\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(rule).toContain("pointer-events: none");
    expect(rule).toContain("mask-image: linear-gradient");
    expect(rule).toContain("36px 36px");
    expect(css).toMatch(/@media print\s*\{\s*\.documents-grid::before\s*\{\s*display:\s*none/);
  });
});
