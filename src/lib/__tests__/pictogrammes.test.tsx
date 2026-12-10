import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { FeatureIcon } from "../../components/FeatureIcon";
import { ACTES, FAMILIES } from "../clientCatalog";
import { AGENTS } from "../ai";
import { TEMPLATE_CATEGORIES } from "../entryTemplates";
import { texteur } from "../i18n";

const emoji = /[\u{1F1E6}-\u{1FAFF}\uFE0F]/u;

describe("Pictogrammes professionnels", () => {
  it("affiche une icône SVG décorative pour chaque entrée des catalogues", () => {
    const fallback = renderToStaticMarkup(<FeatureIcon name="inconnu" />);
    for (const item of [...ACTES, ...FAMILIES, ...AGENTS, ...TEMPLATE_CATEGORIES]) {
      expect(item.icon).not.toMatch(emoji);
      const svg = renderToStaticMarkup(<FeatureIcon name={item.icon} />);
      expect(svg).toContain('<svg');
      expect(svg).toContain('aria-hidden="true"');
      if (item.icon !== "file") expect(svg).not.toBe(fallback);
    }
  });

  it("garde des libellés d'état et de pays lisibles dans les deux langues", () => {
    for (const langue of ["fr", "en"] as const) {
      for (const cle of ["landing.pays.tg", "landing.pays.ci", "obligations.enRetard", "obligations.terminees", "conformiteCentre.aucune"] as const) {
        const label = texteur(langue)(cle);
        expect(label).not.toMatch(emoji);
        expect(label.length).toBeGreaterThan(0);
      }
    }
  });
});
