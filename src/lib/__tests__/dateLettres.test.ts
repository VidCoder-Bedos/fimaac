/**
 * P86 — Un mois écrit en lettres n'est pas une date illisible.
 *
 * La P85 rendait honnête la date **repérée mais impossible**. Restait un trou
 * plus banal : le lecteur unique (P71) ne connaissait que les chiffres, donc
 * « le 15 mars 2026 » n'était pas repéré du tout — l'OCR sortait `missing`, sans
 * un mot, et l'import refusait la ligne « Date illisible ». Mesuré avant ce lot :
 * `parseDate("15 mars 2026")` → `null`, et une pièce « Date : 15 mars 2026 »
 * affichait un champ date absent, `readCount` 2, 0 avertissement.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseDate, parsePeriode } from "../date";
import { fecDate } from "../fec";
import { parseEntriesDelimited, parseImportDate } from "../entryImport";
import { extractFromDocument } from "../ocr";

const lire = (f: string) => readFileSync(join(process.cwd(), f), "utf8");
const doc = (contenu: string) => new File([contenu], "piece.txt", { type: "text/plain" });

describe("P86 > le mois en lettres se lit dans le lecteur unique", () => {
  it("compose les formes françaises courantes", () => {
    expect(parseDate("15 mars 2026")).toBe("2026-03-15");
    expect(parseDate("1er février 2026")).toBe("2026-02-01");
    expect(parseDate("15 FÉVR. 26")).toBe("2026-02-15");
    expect(parseDate("le 31 décembre 2025")).toBe("2025-12-31");
    expect(parseDate("15-sept-2026")).toBe("2026-09-15");
    expect(parseDate("15/mars/2026")).toBe("2026-03-15");
    expect(parseDate("3 août 2024")).toBe("2024-08-03");
  });

  it("ne devine ni le quantième, ni un mois ambigu", () => {
    // Mois sans jour : on n'invente pas le 1er. (P92 : la période, elle, est
    // lisible — c'est `parsePeriode` qui la rend, et l'appelant qui dit le jour
    // manquant.)
    expect(parseDate("mars 2026")).toBeNull();
    expect(parsePeriode("mars 2026")).toEqual({ year: 2026, month: 3 });
    // Jui / ju : juin ou juillet — trop proche pour trancher.
    expect(parseDate("15 juil 2026")).toBe("2026-07-15");
    expect(parseDate("15 juin 2026")).toBe("2026-06-15");
    expect(parseDate("15 jui 2026")).toBeNull();
    // P92 — `mar` et les mois anglais se lisent : dans une date, un jour de
    // semaine ne se tient pas entre le quantième et l'année.
    expect(parseDate("15 mar 2026")).toBe("2026-03-15");
    expect(parseDate("15 March 2026")).toBe("2026-03-15");
  });

  it("refuse une date en lettres qui n'existe pas, comme une date en chiffres", () => {
    expect(parseDate("32 mars 2026")).toBeNull();
    expect(parseDate("29 février 2025")).toBeNull();
    expect(parseDate("29 février 2024")).toBe("2024-02-29");
    expect(parseDate("31 avril 2026")).toBeNull();
  });

  it("les autres lecteurs en héritent sans recopier la règle", () => {
    expect(parseImportDate("15 mars 2026")).toBe("2026-03-15");
    expect(fecDate("15 mars 2026")).toBe("20260315");
    expect(fecDate("le 1er janvier 2026")).toBe("20260101");
  });

  it("une seule table de mois dans le code de lecture", () => {
    const src = lire("src/lib/date.ts");
    expect(src).toContain("MOIS_EN_LETTRES");
    expect(src.match(/janvier:/g)?.length).toBe(1);
    // Ni l'OCR ni l'import ne se donnent une seconde liste de mois.
    for (const f of ["src/lib/ocr.ts", "src/lib/entryImport.ts", "src/lib/fec.ts", "src/lib/montant.ts"]) {
      const autre = lire(f);
      expect(autre).not.toContain("janvier");
      expect(autre).not.toContain("MOIS_EN_LETTRES");
    }
  });
});

describe("P86 > la pièce datée en lettres est enfin lue", () => {
  it("lit « Date : 15 mars 2026 » et ne signale rien", async () => {
    const r = await extractFromDocument(doc("Facture FA-2026-014\nDate : 15 mars 2026\nTVA 18% : 90 000\nTTC : 590 000\n"));
    const date = r.fields.find((f) => f.key === "date")!;
    expect(date.status).toBe("read");
    expect(date.value).toBe("2026-03-15");
    expect(r.readCount).toBe(r.fields.filter((f) => f.status === "read").length);
    expect(r.fields.filter((f) => f.status === "read").map((f) => f.key)).toContain("date");
    expect(r.warnings.some((w) => w.includes("Date de la pièce"))).toBe(false);
  });

  it("signale « 32 mars 2026 » au lieu de la taire (P85 tenue)", async () => {
    const r = await extractFromDocument(doc("Facture FA-2026-014\nDate : 32 mars 2026\nTTC : 590 000\n"));
    const date = r.fields.find((f) => f.key === "date")!;
    expect(date.status).toBe("unreadable");
    expect(date.value).toContain("32 mars 2026");
    expect(date.confidence).toBe(0);
    const message = r.warnings.find((w) => w.includes("Date de la pièce"));
    expect(message).toBeDefined();
    expect(message).toContain("à saisir manuellement");
  });

  it("repère aussi une date en lettres non étiquetée", async () => {
    const r = await extractFromDocument(doc("Facture FA-2026-014\nLomé, le 15 mars 2026\nTTC : 590 000\n"));
    const date = r.fields.find((f) => f.key === "date")!;
    // P93 — le motif « date en lettres nue » vaut 50 : la valeur est lue, mais
    // elle se présente « à confirmer », pas comme une lecture sûre.
    expect(date.status).toBe("uncertain");
    expect(date.confidence).toBe(50);
    expect(date.value).toBe("2026-03-15");
  });
});

describe("P86 > l'import d'écritures daté en lettres", () => {
  it("importe les trois lignes au lieu de les refuser", () => {
    const csv = [
      "Date;Pièce;Journal;Compte;Libellé;Débit;Crédit",
      "15 mars 2026;IMP-LET;VTE;4111;Facture client;1180000;",
      "15 mars 2026;IMP-LET;VTE;7061;Prestation;;1000000",
      "15 mars 2026;IMP-LET;VTE;4431;TVA 18 %;;180000",
    ].join("\n");
    const r = parseEntriesDelimited(csv);
    expect(r.ok).toBe(true);
    expect(r.readRows).toBe(3);
    expect(r.issues.filter((i) => i.level === "error")).toEqual([]);
    expect(r.entries[0]?.date).toBe("2026-03-15");
    expect(r.totals).toEqual({ debit: 1_180_000, credit: 1_180_000 });
  });

  it("refuse toujours franchement une date en lettres impossible", () => {
    const csv = ["Date;Pièce;Compte;Débit;Crédit", "32 mars 2026;IMP-X;4111;1000;"].join("\n");
    const r = parseEntriesDelimited(csv);
    expect(r.readRows).toBe(0);
    expect(r.issues.map((i) => i.message).join(" ")).toContain("Date illisible");
  });
});
