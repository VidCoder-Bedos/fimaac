/**
 * P71 — Une date, un seul lecteur.
 *
 * `entryImport.parseImportDate` refusait un numéro de série Excel et une année
 * à deux chiffres — deux formes que produit un export réel : la ligne
 * d'écriture était rejetée « Date illisible ». `fec.fecDate` n'acceptait que
 * l'ISO **remplie** : `2026-6-5` sortait **vide** du FEC. Une lecture désormais,
 * dans `date.ts`, et des refus qui restent des refus.
 */
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { parseDate } from "../date";
import { parseImportDate, parseEntriesDelimited } from "../entryImport";
import { fecDate } from "../fec";

const LIB = join(process.cwd(), "src/lib");
const lire = (f: string) => readFileSync(join(LIB, f), "utf8");

describe("P71 — une date, un seul lecteur", () => {
  it("reconnaît les formes d'un export réel, et rend toujours l'ISO", () => {
    const cas: [unknown, string][] = [
      ["2026-06-15", "2026-06-15"],
      ["2026-6-5", "2026-06-05"],
      ["20260615", "2026-06-15"],
      ["2026-06-15T00:00:00.000Z", "2026-06-15"],
      ["15/06/2026", "2026-06-15"],
      ["05/03/2026", "2026-03-05"],
      ["15-06-2026", "2026-06-15"],
      ["15.06.2026", "2026-06-15"],
      ["15/06/26", "2026-06-15"],
      ["15/06/99", "1999-06-15"],
      [46188, "2026-06-15"],
      ["46188", "2026-06-15"],
      [new Date(Date.UTC(2026, 5, 15)), "2026-06-15"],
    ];
    const rates = cas.filter(([entree, attendu]) => parseDate(entree) !== attendu);
    expect(rates).toEqual([]);
  });

  it("refuse ce qui n'existe pas — et ne devine pas", () => {
    for (const faux of ["31/02/2026", "2026-02-30", "2026-13-01", "00/00/2026", "abc", "", null, undefined, 60, 0, -5]) {
      expect(parseDate(faux)).toBeNull();
    }
  });

  it("les deux lecteurs de date du dossier donnent la même réponse", () => {
    const cas = ["2026-06-15", "2026-6-5", "15/06/2026", "15/06/26", "46188", "20260615", "31/02/2026", "abc", ""];
    const desaccords: string[] = [];
    for (const c of cas) {
      const lue = parseDate(c);
      if (parseImportDate(c) !== lue) desaccords.push(`${c} → import ${parseImportDate(c)} / noyau ${lue}`);
      const attenduFec = lue ? lue.replace(/-/g, "") : "";
      if (fecDate(c) !== attenduFec) desaccords.push(`${c} → FEC ${fecDate(c)} / attendu ${attenduFec}`);
    }
    expect(desaccords).toEqual([]);
  });

  it("un journal en série Excel ou en année à deux chiffres s'importe", () => {
    // Avant P71 : 3 des 4 lignes refusées, « Aucune pièce importable ».
    const csv = [
      "Date;N° pièce;Compte;Libellé;Débit;Crédit",
      "46188;F1;4111;Client;500000;",
      "46188;F1;701;Vente;;500000",
      "15/06/26;F2;571;Caisse;100000;",
      "15/06/26;F2;401;Fournisseur;;100000",
    ].join("\n");
    const rapport = parseEntriesDelimited(csv);
    const dates = rapport.issues.filter((i) => /Date illisible/.test(i.message));
    expect(dates).toEqual([]);
    expect(rapport.entries.length).toBe(2);
    expect(rapport.entries.map((e) => e.date)).toEqual(["2026-06-15", "2026-06-15"]);
  });

  it("le source ne contient plus qu'une seule lecture", () => {
    // La validation « 31 février » et l'époque Excel ne vivent qu'à un endroit.
    const fichiers = readdirSync(LIB).filter((f) => f.endsWith(".ts"));
    const validateurs = fichiers.filter((f) => lire(f).includes("1899, 11, 30"));
    expect(validateurs).toEqual(["date.ts"]);
    for (const f of ["entryImport.ts", "fec.ts", "ocr.ts"]) expect(lire(f)).toContain('from "./date"');
  });
});
