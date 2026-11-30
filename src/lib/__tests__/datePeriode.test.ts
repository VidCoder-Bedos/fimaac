/**
 * P92 — Un mois sans quantième n'est pas une date illisible.
 *
 * La P86 lisait « 15 mars 2026 » ; deux formes réelles restaient dehors :
 * le **mois anglais** (`15 March 2026`, `March 15, 2026`) et le **mois sans
 * jour** (`mars 2026`, `03/2026`). Le second est refusé comme date — on
 * n'invente pas le 1er — mais le message disait « date illisible » pour une
 * période parfaitement lisible : un refus juste avec un motif faux.
 *
 * Ici : ce qui est lisible se dit (`parsePeriode`), ce qui manque se nomme (le
 * quantième), ce qui n'existe pas se refuse. Rien n'est converti en 1er du mois.
 */
import { describe, expect, it } from "vitest";
import { parseDate, parsePeriode } from "../date";
import { parseEntriesDelimited } from "../entryImport";
import { extractFromDocument } from "../ocr";

const doc = (contenu: string) => new File([contenu], "piece.txt", { type: "text/plain" });

describe("P92 > les mois anglais se lisent", () => {
  it("jour puis mois, dans les deux ordres", () => {
    expect(parseDate("15 March 2026")).toBe("2026-03-15");
    expect(parseDate("15-March-2026")).toBe("2026-03-15");
    expect(parseDate("March 15, 2026")).toBe("2026-03-15");
    expect(parseDate("Mar 15 2026")).toBe("2026-03-15");
    expect(parseDate("1st January 26")).toBe("2026-01-01");
  });

  it("distingue juin et juillet là où le français ne le peut pas", () => {
    expect(parseDate("15 june 2026")).toBe("2026-06-15");
    expect(parseDate("15 july 2026")).toBe("2026-07-15");
    expect(parseDate("15 jun 2026")).toBe("2026-06-15");
    expect(parseDate("15 jul 2026")).toBe("2026-07-15");
    // Le français reste refusé sur son ambiguïté propre.
    expect(parseDate("15 jui 2026")).toBeNull();
  });

  it("mar est mars : un jour de semaine ne se tient pas dans une date", () => {
    expect(parseDate("15 mar 2026")).toBe("2026-03-15");
    expect(parseDate("15 mar. 2026")).toBe("2026-03-15");
    // Et la date impossible reste refusée, anglais compris.
    expect(parseDate("32 March 2026")).toBeNull();
    expect(parseDate("30 February 2026")).toBeNull();
    expect(parseDate("29 February 2024")).toBe("2024-02-29");
  });
});

describe("P92 > un mois sans jour est une période, pas une date", () => {
  it("parseDate refuse toujours : le quantième ne s'invente pas", () => {
    expect(parseDate("mars 2026")).toBeNull();
    expect(parseDate("March 2026")).toBeNull();
    expect(parseDate("03/2026")).toBeNull();
  });

  it("parsePeriode lit la période", () => {
    expect(parsePeriode("mars 2026")).toEqual({ year: 2026, month: 3 });
    expect(parsePeriode("March 2026")).toEqual({ year: 2026, month: 3 });
    expect(parsePeriode("MAR. 2026")).toEqual({ year: 2026, month: 3 });
    expect(parsePeriode("03/2026")).toEqual({ year: 2026, month: 3 });
    expect(parsePeriode("3-2026")).toEqual({ year: 2026, month: 3 });
    expect(parsePeriode("2026-03")).toEqual({ year: 2026, month: 3 });
    expect(parsePeriode("le 1er mars 2026")).toEqual({ year: 2026, month: 3 });
  });

  it("parsePeriode refuse ce qui n'est pas une période", () => {
    expect(parsePeriode("13/2026")).toBeNull();
    expect(parsePeriode("mars")).toBeNull();
    expect(parsePeriode("bientôt")).toBeNull();
    // Un jour écrit mais impossible n'est pas une période : c'est une date fausse.
    expect(parsePeriode("32 mars 2026")).toBeNull();
    expect(parsePeriode("29 février 2025")).toBeNull();
    expect(parsePeriode("T1 2026")).toBeNull(); // un trimestre n'est pas un mois
    expect(parsePeriode("")).toBeNull();
  });

  it("ne confond pas la période avec la date qu'elle contient", () => {
    // Un jour réel reste une date : c'est `parseDate` qui le lit, pas la période.
    expect(parseDate("1er mars 2026")).toBe("2026-03-01");
    expect(parsePeriode("1er mars 2026")).toEqual({ year: 2026, month: 3 });
  });
});

describe("P92 > l'import nomme ce qui manque", () => {
  const entete = "Date;Piece;Compte;Libelle;Debit;Credit";

  it("un mois sans quantième est refusé pour son quantième, pas pour « illisible »", () => {
    const r = parseEntriesDelimited(`${entete}\nmars 2026;IMP-1;4111;Facture client;1180000;\nmars 2026;IMP-1;701;Vente; ;1180000`);
    expect(r.entries).toHaveLength(0);
    const messages = r.issues.map((i) => i.message).join(" | ");
    expect(messages).toContain("quantième");
    expect(messages).toContain("03/2026");
    expect(messages).not.toContain("illisible");
  });

  it("une date vraiment illisible garde son motif", () => {
    const r = parseEntriesDelimited(`${entete}\nbientot;IMP-1;4111;Facture client;1180000;\nbientot;IMP-1;701;Vente; ;1180000`);
    expect(r.entries).toHaveLength(0);
    expect(r.issues.map((i) => i.message).join(" | ")).toContain("illisible");
  });

  it("une date anglaise complète passe", () => {
    const r = parseEntriesDelimited(`${entete}\n15 March 2026;IMP-1;4111;Facture client;1180000;\n15 March 2026;IMP-1;701;Vente; ;1180000`);
    // Deux lignes, une seule pièce : c'est la pièce qui porte la date.
    expect(r.entries).toHaveLength(1);
    expect(r.entries[0].date).toBe("2026-03-15");
    expect(r.entries[0].lines).toHaveLength(2);
  });
});

describe("P92 > l'OCR ne déclare plus le champ absent", () => {
  it("« Date : mars 2026 » est une date incomplète, pas un champ manquant", async () => {
    const r = await extractFromDocument(doc("Facture FA-2026-014\nDate : mars 2026\nTVA 18% : 90 000\nTTC : 590 000\n"));
    const date = r.fields.find((f) => f.key === "date");
    expect(date?.status).toBe("unreadable");
    expect(date?.note).toContain("quantième");
    expect(date?.note).toContain("03/2026");
    // La pièce n'est pas déclarée muette sur sa date : l'avertissement la nomme.
    expect(r.warnings.join(" ")).toContain("Date de la pièce");
  });

  it("une date complète en anglais se lit", async () => {
    const r = await extractFromDocument(doc("Invoice FA-2026-014\nDate: 15 March 2026\nTVA 18% : 90 000\n"));
    const date = r.fields.find((f) => f.key === "date");
    expect(date?.status).toBe("read");
    expect(date?.value).toBe("2026-03-15");
  });

  it("une date vraiment illisible garde son motif", async () => {
    const r = await extractFromDocument(doc("Facture FA-1\nDate : 32/13/2026\nTTC : 590 000\n"));
    const date = r.fields.find((f) => f.key === "date");
    expect(date?.status).toBe("unreadable");
    expect(date?.note).toContain("non reconnue");
  });
});
