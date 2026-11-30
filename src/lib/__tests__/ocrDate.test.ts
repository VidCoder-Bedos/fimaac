/**
 * P85 — Une date qu'on ne sait pas lire n'est pas une date lue.
 *
 * L'OCR conserve le texte brut quand `parseDate` échoue (P71 : « un humain doit
 * pouvoir la corriger »), mais il le rangeait en `read`, avec sa confiance de
 * motif : la pièce affichait « Date · Lu · 32/13/2026 », comptait un champ lu de
 * plus, et rien ne demandait de correction. Mesuré avant ce lot : sur
 * « Date : 32/13/2026 », le champ date était **lu** à 85 % de confiance.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { extractFromDocument } from "../ocr";

const lire = (f: string) => readFileSync(join(process.cwd(), f), "utf8");

const doc = (contenu: string, nom = "piece.txt") => new File([contenu], nom, { type: "text/plain" });

describe("P85 — la date illisible ne se fait pas passer pour lue", () => {
  it("refuse une date impossible et garde le texte brut sous les yeux", async () => {
    const r = await extractFromDocument(doc("Facture FA-2026-014\nDate : 32/13/2026\nTVA 18% : 90 000\nTTC : 590 000\n"));
    const date = r.fields.find((f) => f.key === "date")!;
    expect(date.status).toBe("unreadable");
    expect(date.value).toBe("32/13/2026");
    expect(date.confidence).toBe(0);
    expect(date.note).toContain("non reconnue");
    // La pièce reste partiellement lue : le numéro et les montants sont bons.
    expect(r.fields.find((f) => f.key === "numero")!.status).toBe("read");
    expect(r.fields.find((f) => f.key === "ttc")!.status).toBe("read");
  });

  it("compte la date comme une zone à saisir, pas comme une donnée acquise", async () => {
    const r = await extractFromDocument(doc("Facture FA-2026-014\nDate : 32/13/2026\nTTC : 590 000\n"));
    const lus = r.fields.filter((f) => f.status === "read").length;
    expect(r.readCount).toBe(lus);
    expect(r.readCount).toBe(r.fields.filter((f) => f.status === "read").length);
    // Le champ date n'est pas dans les lus.
    expect(r.fields.filter((f) => f.status === "read").map((f) => f.key)).not.toContain("date");
  });

  it("dit à l'humain quoi faire", async () => {
    const r = await extractFromDocument(doc("Facture FA-2026-014\nDate : 32/13/2026\nTTC : 590 000\n"));
    const message = r.warnings.find((w) => w.includes("Date de la pièce"));
    expect(message).toBeDefined();
    expect(message).toContain("32/13/2026");
    expect(message).toContain("à saisir manuellement");
  });

  it("lit normalement une date qui existe, et la met en forme canonique", async () => {
    const r = await extractFromDocument(doc("Facture FA-2026-014\nDate : 15/03/2026\nTTC : 590 000\n"));
    const date = r.fields.find((f) => f.key === "date")!;
    expect(date.status).toBe("read");
    expect(date.value).toBe("2026-03-15");
    expect(r.warnings.some((w) => w.includes("Date de la pièce"))).toBe(false);
  });

  it("un mois à 13 est refusé comme un jour à 32", async () => {
    const r = await extractFromDocument(doc("Date : 05/13/2026\n"));
    const date = r.fields.find((f) => f.key === "date")!;
    expect(date.status).toBe("unreadable");
    expect(date.value).toBe("05/13/2026");
  });

  it("l'avertissement est calculé au même endroit pour tous les lecteurs de texte", () => {
    const src = lire("src/lib/ocr.ts");
    // La règle de date n'est pas recopiée : elle passe par `date.ts` (P71).
    expect(src).toContain("parseDate(raw)");
    expect(src).toContain("avertissementsDeChamps(");
    expect(src.match(/avertissementsDeChamps\(/g)!.length).toBeGreaterThanOrEqual(4); // définie + 3 lecteurs
    // Et aucun chemin ne « devine » une date du jour.
    expect(src).not.toContain("new Date().toISOString().slice(0, 10)");
  });
});
