/**
 * P70 — Un montant, cinq lecteurs, un seul jugement.
 *
 * La P69 avait ramené les deux lecteurs de balance à une règle. Restaient
 * quatre autres juges — `importers.parseAmount`, `format.parseFcfa`,
 * `entryImport.parseImportAmount`, `ocr.normalizeAmount` — et une même cellule
 * recevait jusqu'à quatre réponses : « 1,250,000 » valait 1, 1, 1 250 et
 * 1 250 000 ; « 12,345 » valait 12, 12, 12,345 et 12 345. Ces tests tiennent le
 * comportement (même franc) **et** le source (une seule implémentation).
 */
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { parseMontant } from "../montant";
import { parseAmount as montantImport } from "../importers";
import { parseFcfa } from "../format";
import { parseImportAmount } from "../entryImport";
import { normalizeAmount } from "../ocr";

const LIB = join(process.cwd(), "src/lib");
const lire = (f: string) => readFileSync(join(LIB, f), "utf8");
const entier = (n: number | null) => (n === null ? null : Math.round(n));

describe("P70 — un seul jugement sur un montant", () => {
  it("les cinq lecteurs donnent le même franc sur les montants pièges", () => {
    const cas = [
      "500 000 D", "12,345", "1.250.000", "1,250,000", "12 000 FCFA",
      "2 500-", "3 000 Cr", "(510 173)", "−3 000", "1 234,56", "12 000 USD",
    ];
    const desaccords: string[] = [];
    for (const c of cas) {
      const attendu = entier(parseMontant(c)) as number;
      // Tous ces cas sont lisibles : chaque lecteur doit rendre le même franc.
      const obtenus: Record<string, number> = {
        noyau: attendu,
        importers: montantImport(c),
        format: parseFcfa(c),
        entryImport: entier(parseImportAmount(c)) as number,
        ocr: Number(normalizeAmount(c)),
      };
      for (const [nom, v] of Object.entries(obtenus)) {
        if (v !== attendu) desaccords.push(`${JSON.stringify(c)} → ${nom} ${v} (attendu ${attendu})`);
      }
    }
    expect(desaccords).toEqual([]);
  });

  it("les deux bugs mesurés sont corrigés partout", () => {
    // « 1,250,000 » : 1 FCFA pour deux lecteurs, 1 250 pour un troisième.
    for (const f of [montantImport, parseFcfa]) expect(f("1,250,000")).toBe(1250000);
    expect(entier(parseImportAmount("1,250,000"))).toBe(1250000);
    expect(Number(normalizeAmount("1,250,000"))).toBe(1250000);
    // « 12,345 » : 12 pour deux lecteurs, 12,345 pour l'import d'écritures.
    expect(montantImport("12,345")).toBe(12345);
    expect(parseFcfa("12,345")).toBe(12345);
    expect(parseImportAmount("12,345")).toBe(12345);
    // « 500 000 D » : refusé par l'import d'écritures.
    expect(parseImportAmount("500 000 D")).toBe(500000);
    // « 2 500- » : signe perdu (+2 500) par les deux lecteurs d'écran.
    expect(montantImport("2 500-")).toBe(-2500);
    expect(parseFcfa("2 500-")).toBe(-2500);
  });

  it("chaque lecteur garde sa politique d'appel — et c'est écrit", () => {
    // Le noyau refuse ; les lecteurs d'écran valent zéro ; l'import distingue.
    expect(parseMontant("abc")).toBeNull();
    expect(montantImport("abc")).toBe(0);
    expect(parseFcfa("abc")).toBe(0);
    expect(parseImportAmount("abc")).toBeNull();
    expect(normalizeAmount("abc")).toBeNull();
    // Cellule vide : 0 pour l'import d'écritures, « pas un montant » ailleurs.
    expect(parseMontant("")).toBeNull();
    expect(parseImportAmount("")).toBe(0);
    // Seule règle propre à la saisie : les multiplicateurs compacts.
    expect(parseFcfa("1,5 M")).toBe(1500000);
    expect(parseFcfa("250 k")).toBe(250000);
    expect(parseMontant("1,5 M")).toBeNull();
  });

  it("le texte OCR est nettoyé avant d'être jugé, pas jugé autrement", () => {
    expect(Number(normalizeAmount("Montant : 1 250 000,00 FCFA"))).toBe(1250000);
    expect(Number(normalizeAmount("12 000 TTC"))).toBe(12000);
    expect(normalizeAmount("")).toBeNull();
  });

  it("le source ne contient plus qu'une seule implémentation", () => {
    const fichiers = readdirSync(LIB).filter((f) => f.endsWith(".ts"));
    const juges = fichiers.filter((f) => lire(f).includes('lastIndexOf(",")'));
    expect(juges).toEqual(["montant.ts"]);
    for (const f of ["importers.ts", "format.ts", "entryImport.ts", "ocr.ts", "balanceImport.ts"]) {
      expect(lire(f)).toContain('from "./montant"');
    }
  });
});
