/**
 * P115 — Un lien s'écrit une fois, et se relit.
 *
 * Le geste « voir le grand livre de ce compte » demandait deux écritures d'URL
 * successives (l'onglet, puis le compte). Chacune repartait de la même chaîne
 * périmée : la seconde écrasait la première, et l'on arrivait sur le grand livre
 * sans compte. Ici on vérifie la composition **et** son aller-retour avec les
 * lecteurs de P77 (onglet) et P104 (filtre) — un lien qui ne se relit pas est un
 * lien qui ne fait rien.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { lienEcran } from "../lienEcran";
import { lireOnglet } from "../ongletUrl";
import { lireValeur } from "../filtresUrl";
import { seedDatabase } from "../seed";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

const ONGLETS = ["entries", "ledger", "balance", "chart"] as const;
const DEFAUT = "entries";
const COMPTES = ["1011", "1013", "401", "411", "601"] as const;

const lien = (onglet: string, compte: string, recherche = "") =>
  lienEcran(onglet, ONGLETS, DEFAUT, "compte", compte, COMPTES, "", recherche);

describe("P115 > composer un lien d'écran", () => {
  it("l'onglet et le compte tiennent dans une seule chaîne", () => {
    expect(lien("ledger", "401")).toBe("?onglet=ledger&compte=401");
  });

  it("le lien se relit : les deux lecteurs retrouvent les deux valeurs", () => {
    const q = lien("ledger", "401");
    expect(lireOnglet(q, ONGLETS, DEFAUT)).toBe("ledger");
    expect(lireValeur(q, "compte", COMPTES, "")).toBe("401");
  });

  it("les autres paramètres de l'écran survivent (classe, exercice)", () => {
    const q = lien("ledger", "401", "?classe=4&exercice=2026");
    expect(q).toContain("classe=4");
    expect(q).toContain("exercice=2026");
    expect(lireOnglet(q, ONGLETS, DEFAUT)).toBe("ledger");
    expect(lireValeur(q, "compte", COMPTES, "")).toBe("401");
  });

  it("un compte inconnu n'est pas écrit (pas de `?compte=` menteur)", () => {
    const q = lien("ledger", "999");
    expect(q).toBe("?onglet=ledger");
    expect(lireValeur(q, "compte", COMPTES, "")).toBe("");
  });

  it("le défaut d'onglet n'est pas écrit : une URL propre reste propre", () => {
    expect(lien("entries", "401")).toBe("?compte=401");
  });
});

describe("P115 > le lien du compte sur la démo", () => {
  it("chaque compte mouvementé produit un lien qui se relit", () => {
    const db = seedDatabase();
    const codes = db.accounts.filter((a) => a.postable).map((a) => a.code);
    const mouvementes = new Set<string>();
    for (const e of db.entries) {
      if (e.status !== "validated") continue;
      for (const l of e.lines) mouvementes.add(l.accountId);
    }
    expect(mouvementes.size).toBeGreaterThan(0);
    for (const code of mouvementes) {
      const q = lienEcran("ledger", ONGLETS, DEFAUT, "compte", code, codes, "");
      expect(lireOnglet(q, ONGLETS, DEFAUT)).toBe("ledger");
      expect(lireValeur(q, "compte", codes, "")).toBe(code);
    }
  });
});

describe("P115 > l'écran câble le geste (garde de source)", () => {
  const source = lire("src/pages/Accounting.tsx");
  const hook = lire("src/lib/useOngletUrl.ts");

  it("la page compose le lien avec le hook, une seule fois", () => {
    expect(source).toContain('useLienEcran(');
    expect(source).toContain('ouvrirGrandLivre("ledger", code)');
  });

  it("chaque ligne de balance porte un bouton de grand livre nommé", () => {
    expect(source).toContain("aria-label={`Grand livre du compte ${r.code}`}");
    expect(source).toContain("onClick={(e) => { e.stopPropagation(); onVoirGrandLivre(r.code); }}");
  });

  it("le hook écrit une seule fois l'URL, avec `lienEcran`", () => {
    const corps = hook.slice(hook.indexOf("export function useLienEcran"));
    expect(corps).toContain("lienEcran(onglet, ongletValides, ongletDefaut, cle, valeur");
    // Deux setParams dans le même geste = le second écrase le premier.
    expect(corps.split("setParams(").length - 1).toBe(1);
  });
});
