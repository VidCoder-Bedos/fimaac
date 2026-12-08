import { beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { attendreMutations, getDB, resetDB, DB_VERSION } from "../store";
import { setLangue } from "../actions";
import { CATALOGUE, LANGUES, NOM_LANGUE, langueDepuis, t, type Cle } from "../i18n";

const lire = (f: string) => readFileSync(join(process.cwd(), f), "utf8");
const clesFr = Object.keys(CATALOGUE.fr) as Cle[];

/**
 * P194 — une langue se choisit, et un libellé se dit.
 *
 * Promesse 2 : le produit n'existait qu'en français, et pas même par décision —
 * par accident (libellés écrits en dur). Ce lot pose la mécanique et la garde ;
 * la portée (navigation et menu utilisateur) est nommée, pas suggérée.
 */
describe("P194 — la bascule de langue", () => {
  beforeEach(() => {
    resetDB();
  });

  it("le catalogue est parfait : mêmes clés de part et d'autre, aucune valeur vide", () => {
    const clesEn = Object.keys(CATALOGUE.en);
    expect(clesEn.sort()).toEqual([...clesFr].sort());
    for (const langue of LANGUES) {
      for (const cle of clesFr) {
        expect(CATALOGUE[langue][cle], `${langue}:${cle}`).toBeTruthy();
        expect(CATALOGUE[langue][cle].trim(), `${langue}:${cle}`).not.toBe("");
      }
    }
  });

  it("aucune valeur ne laisse fuir une clé technique à l'écran", () => {
    for (const langue of LANGUES) {
      for (const cle of clesFr) {
        const valeur = CATALOGUE[langue][cle];
        expect(valeur, `${langue}:${cle}`).not.toMatch(/^(nav|section|shell)\./);
        expect(valeur, `${langue}:${cle}`).not.toMatch(/\b[a-z]+\.[a-z][A-Za-z]+\b/);
      }
    }
  });

  it("t() dit le libellé de la langue demandée, et jamais la clé", () => {
    expect(t("nav.tableauDeBord", "fr")).toBe("Tableau de bord");
    expect(t("nav.tableauDeBord", "en")).toBe("Dashboard");
    expect(t("shell.deconnexion", "en")).toBe("Sign out");
    for (const langue of LANGUES) {
      for (const cle of clesFr) {
        expect(t(cle, langue), `${langue}:${cle}`).not.toBe(cle);
      }
    }
  });

  it("une langue inconnue retombe sur le français, sans casser l'écran", () => {
    expect(langueDepuis("en")).toBe("en");
    expect(langueDepuis("fr")).toBe("fr");
    expect(langueDepuis("de")).toBe("fr");
    expect(langueDepuis(undefined)).toBe("fr");
    expect(langueDepuis(null)).toBe("fr");
    expect(langueDepuis(42)).toBe("fr");
    // `t` avec une langue fabriquée reste serviable : le français est la référence.
    expect(t("nav.rapports", "xx" as never)).toBe("Rapports");
  });

  it("les langues offertes sont nommées dans leur propre langue", () => {
    expect([...LANGUES]).toEqual(["fr", "en"]);
    expect(NOM_LANGUE.fr).toBe("Français");
    expect(NOM_LANGUE.en).toBe("English");
  });

  it("le dossier garde la langue choisie, et la préférence n'est pas un fait de dossier", async () => {
    expect(getDB().preferences.langue).toBe("fr");
    const traces = getDB().auditLogs.length;
    expect(setLangue("en")).toEqual({ ok: true });
    await attendreMutations();
    expect(getDB().preferences.langue).toBe("en");
    // Changer de langue ne raconte rien du dossier : aucune trace.
    expect(getDB().auditLogs.length).toBe(traces);
  });

  it("une langue inconnue n'est jamais écrite : elle vaut le français", async () => {
    setLangue("en");
    await attendreMutations();
    expect(setLangue("klingon")).toEqual({ ok: true });
    await attendreMutations();
    expect(getDB().preferences.langue).toBe("fr");
  });

  it("choisir la langue déjà en place n'écrit rien", async () => {
    const avant = getDB();
    setLangue("fr");
    await attendreMutations();
    expect(getDB()).toBe(avant);
  });

  it("le schéma porte les préférences, et un état antérieur reçoit le français", () => {
    expect(DB_VERSION).toBeGreaterThanOrEqual(10);
    expect(getDB().preferences).toEqual({ langue: "fr" });
  });

  it("la navigation ne porte plus un seul libellé en dur : elle porte des clés", () => {
    const source = lire("src/components/AppLayout.tsx");
    // Les entrées de nav sont des objets `{ to, cle, icon }`.
    expect(source).not.toMatch(/label: "/);
    const cles = [...source.matchAll(/cle: "([^"]+)"/g)].map((m) => m[1]);
    expect(cles.length).toBeGreaterThan(30);
    for (const cle of cles) {
      expect(clesFr, `clé absente du catalogue : ${cle}`).toContain(cle as Cle);
    }
  });

  it("la bascule est offerte à l'écran, avec les deux langues", () => {
    const source = lire("src/components/AppLayout.tsx");
    expect(source).toContain("LANGUES.map");
    expect(source).toContain("setLangue(");
    expect(source).toContain('aria-pressed=');
  });
});
