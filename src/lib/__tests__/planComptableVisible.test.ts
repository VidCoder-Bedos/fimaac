/**
 * P126 — Ce que le clavier parcourt, c'est ce qui est affiché.
 *
 * Défaut mesuré : dans le plan comptable, les comptes sont rangés en huit
 * classes repliables, et les lignes ne s'ouvraient qu'au **double-clic**. Un
 * parcours qui aurait suivi la liste complète aurait envoyé le focus dans une
 * ligne repliée : la ligne changerait, l'écran non.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { comptesAffiches } from "../planComptableVisible";
import type { Account } from "../types";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

const compte = (code: string, classNumber: number, postable = true): Account => ({
  code,
  label: `Compte ${code}`,
  classNumber: classNumber as Account["classNumber"],
  parentCode: null,
  type: "account",
  normalBalance: "debit",
  postable,
});

const plan = [
  compte("401", 4),
  compte("101", 1),
  compte("601", 6),
  compte("4111", 4),
  compte("102", 1),
  compte("701", 7),
];

describe("P126 > le parcours suit ce qui est affiché", () => {
  it("une classe ouverte ne livre que ses comptes, dans l'ordre des codes", () => {
    expect(comptesAffiches(plan, 4, "").map((a) => a.code)).toEqual(["401", "4111"]);
    expect(comptesAffiches(plan, 1, "").map((a) => a.code)).toEqual(["101", "102"]);
  });

  it("aucune classe ouverte : rien à parcourir", () => {
    expect(comptesAffiches(plan, null, "")).toEqual([]);
  });

  it("une recherche affiche toutes les classes, comptes croissants", () => {
    expect(comptesAffiches(plan, null, "10").map((a) => a.code)).toEqual(["101", "102"]);
    expect(comptesAffiches(plan, 4, "01").map((a) => a.code)).toEqual(["101", "401", "601", "701"]);
  });

  it("la recherche ignore la casse et les espaces autour", () => {
    const libelles = [{ ...compte("401", 4), label: "Fournisseurs Divers" }];
    expect(comptesAffiches(libelles, null, "  DIVERS ").map((a) => a.code)).toEqual(["401"]);
  });

  it("un compte d'une classe repliée n'est pas dans le parcours", () => {
    const vus = comptesAffiches(plan, 4, "").map((a) => a.code);
    expect(vus).not.toContain("601");
    expect(vus).not.toContain("101");
  });

  it("le tri est par classe puis par code, quel que soit l'ordre d'entrée", () => {
    const desordre = [compte("701", 7), compte("101", 1), compte("4111", 4), compte("401", 4)];
    expect(comptesAffiches(desordre, null, "1").map((a) => a.code)).toEqual(["101", "4111", "701", "401"].sort((a, b) => {
      const ca = desordre.find((d) => d.code === a)!.classNumber;
      const cb = desordre.find((d) => d.code === b)!.classNumber;
      return ca - cb || a.localeCompare(b);
    }));
  });

  it("ne modifie pas la liste reçue", () => {
    const copie = [...plan];
    comptesAffiches(plan, 1, "");
    expect(plan).toEqual(copie);
  });
});

describe("P126 > le plan comptable câble le parcours (garde de source)", () => {
  const source = lire("src/pages/Accounting.tsx");

  it("le rang vient de la fonction pure, pas d'un compteur local", () => {
    expect(source).toContain("const visibles = comptesAffiches(accounts, q ? null : openClass, q);");
    expect(source).toContain("const rang = new Map(visibles.map((a, i) => [a.code, i]));");
  });

  it("les flèches passent par la règle du geste, bornées par les lignes affichées", () => {
    expect(source).toContain("const suivant = prochainIndex(index, e.key, visibles.length);");
    expect(source).toContain("lignesRef.current[suivant]?.focus();");
  });

  it("Entrée n'ouvre que les comptes imputables", () => {
    expect(source).toContain("if (compte.postable && onOpen) onOpen(compte.code);");
  });

  it("le tableau dit son parcours au lecteur d'écran", () => {
    expect(source).toContain("aria-label={`Comptes de la classe ${c} — parcourez avec les flèches, ouvrez avec Entrée`}");
  });

  it("aucun tableau à double-clic ne reste sans parcours au clavier", () => {
    const pages = readdirSync(join(ROOT, "src/pages")).filter((f) => f.endsWith(".tsx"));
    expect(pages.length).toBeGreaterThan(10);
    const fautifs: string[] = [];
    for (const f of pages) {
      for (const ligne of lire(`src/pages/${f}`).split("\n")) {
        if (ligne.includes("onDoubleClick") && ligne.includes("<tr")) {
          if (!ligne.includes("onKeyDown") || !ligne.includes("tabIndex")) fautifs.push(`${f}: ${ligne.slice(0, 60)}`);
        }
      }
    }
    expect(fautifs).toEqual([]);
  });
});
