import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PrintLine } from "../../components/StatementsPrint";
import { CATALOGUE, texteur, type Cle } from "../i18n";
import { fcfa } from "../format";

const src = readFileSync(resolve(__dirname, "../../components/LiassePrint.tsx"), "utf8");
const printLine = readFileSync(resolve(__dirname, "../../components/StatementsPrint.tsx"), "utf8");
const cles = Object.keys(CATALOGUE.fr).filter((cle) => cle.startsWith("liassePrint.")) as Cle[];

describe("P208 > la liasse imprimée suit la langue du dossier", () => {
  it("les clés sont utilisées et gardent les mêmes paramètres", () => {
    expect(cles.length).toBeGreaterThanOrEqual(90);
    for (const cle of cles) {
      expect(src).toContain(`"${cle}"`);
      expect(CATALOGUE.en[cle].trim()).toBeTruthy();
      const places = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
      expect(places(CATALOGUE.en[cle]), cle).toEqual(places(CATALOGUE.fr[cle]));
    }
  });
  it("l'anglais ne recopie pas les formulations françaises", () => {
    const francais = /[éèêëàâçùûôîïœ]|\b(trésorerie|montant|bilan|résultat|écart|contrôle|avertissement|imprimée)\b/i;
    expect(cles.filter((cle) => francais.test(CATALOGUE.en[cle].replace(/\{\w+\}/g, "")))).toEqual([]);
  });
  it("les noms de tableaux et les avertissements restent explicites", () => {
    expect(texteur("en")("liassePrint.actif")).toBe("Balance sheet — assets");
    expect(texteur("en")("liassePrint.equilibreNon", { montant: "1,000 FCFA" })).toContain("NOT ready to file");
    expect(texteur("en")("liassePrint.edite", { date: "01/02/2026" })).toContain("authorised professional");
    expect(texteur("en")("liassePrint.traduction")).toContain("reference only");
    expect(src).toContain('langue === "en" && <p className="mt-1">{tr("liassePrint.traduction")}');
    expect(src).toContain('aria-label={tr("liassePrint.controlesAria")}');
    expect(src).toContain('ecart === 0');
    expect(src).toContain('tafire.ecart === 0');
  });
  it("les textes connus des moteurs passent par le traducteur sans remplacer les données", () => {
    for (const valeur of ["tafire.reason || \"\"", "z.label", "f.label", "n.title", "c.title", "c.detail", "c.sheet"]) {
      expect(src).toContain(`texteLiasseImprimee(${valeur}, langue)`);
    }
  });
  it("les lignes et les montants prennent la langue sans changer leur valeur", () => {
    expect(src).toContain('<PrintLine langue={langue}');
    expect(printLine).toContain('fcfa(Math.abs(value), langue)');
    expect(fcfa(1234567, "en")).toBe("1,234,567 FCFA");
    expect(src).toContain('n.totalN === null ? "—"');
  });
  it("imprime les montants positifs et négatifs dans la langue choisie", () => {
    expect(renderToStaticMarkup(createElement(PrintLine, { label: "A", value: 1234567, langue: "en" }))).toContain("1,234,567 FCFA");
    expect(renderToStaticMarkup(createElement(PrintLine, { label: "A", value: -1234567, langue: "en" }))).toContain("(1,234,567 FCFA)");
    expect(renderToStaticMarkup(createElement(PrintLine, { label: "A", value: 1234567 }))).toContain("1 234 567 FCFA");
    expect(renderToStaticMarkup(createElement(PrintLine, { label: "A", value: 0 }))).toBe("");
    expect(renderToStaticMarkup(createElement(PrintLine, { label: "A", value: 0, bold: true }))).toContain("0 FCFA");
  });
  it("le fichier ne réintroduit pas d'accent hors commentaires", () => {
    const sans = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    expect(sans.match(/[À-ÿ]/g) ?? []).toEqual([]);
  });
});
