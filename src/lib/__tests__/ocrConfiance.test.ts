/**
 * P93 — Un champ lu à 50 % ne se présente pas comme lu.
 *
 * Les motifs de l'extracteur ne se valent pas : une date étiquetée vaut 85, une
 * date en lettres nue vaut 50. Les deux sortaient « Lu », avec le même badge et
 * la même autorité, et la moyenne par pièce noyait le champ faible dans les
 * autres. Ici : la valeur reste (elle est réelle), la réserve se dit, et la
 * pièce la compte — sans jamais ranger un champ à confirmer parmi les zones
 * illisibles.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { extractFromDocument, statutDepuisConfiance } from "../ocr";
import { seedDatabase } from "../seed";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");
const doc = (contenu: string, nom = "piece.txt") => new File([contenu], nom, { type: "text/plain" });

describe("P93 > un seul seuil, une seule règle", () => {
  it("le seuil est nommé, et il vaut 70", () => {
    // La constante est interne (`ocr.ts` la définit une fois) : le seuil se
    // vérifie par la règle, pas par une importation de plus.
    expect(lire("src/lib/ocr.ts")).toContain("const SEUIL_CONFIANCE = 70;");
  });

  it("au-dessus du seuil on lit, en dessous on propose", () => {
    expect(statutDepuisConfiance(90)).toBe("read");
    expect(statutDepuisConfiance(85)).toBe("read");
    expect(statutDepuisConfiance(70)).toBe("read");
    expect(statutDepuisConfiance(69)).toBe("uncertain");
    expect(statutDepuisConfiance(50)).toBe("uncertain");
    expect(statutDepuisConfiance(0)).toBe("uncertain");
  });

  it("la règle n'est pas recopiée : les données de démonstration l'importent", () => {
    const seed = lire("src/lib/seed.ts");
    expect(seed).toContain("statutDepuisConfiance");
    expect(seed).not.toMatch(/status:\s*"read"\s*as const,\s*confidence/);
  });
});

describe("P93 > un motif faible donne une valeur à confirmer", () => {
  it("la date en lettres nue est lue à 50 % — et le dit", async () => {
    const r = await extractFromDocument(doc("Facture FA-2026-014\nLomé, le 15 mars 2026\nTTC : 590 000\n"));
    const date = r.fields.find((f) => f.key === "date")!;
    expect(date.status).toBe("uncertain");
    expect(date.value).toBe("2026-03-15"); // la valeur n'est pas jetée
    expect(date.confidence).toBe(50);
    const message = r.warnings.find((w) => w.includes("Date de la pièce"))!;
    expect(message).toContain("confiance faible (50 %)");
    expect(message).toContain("à confirmer");
  });

  it("un champ étiqueté et sûr reste « lu », sans avertissement", async () => {
    const r = await extractFromDocument(doc("Date : 15/03/2026\nTTC : 590 000\n"));
    const date = r.fields.find((f) => f.key === "date")!;
    expect(date.status).toBe("read");
    expect(date.confidence).toBe(85);
    expect(r.warnings.some((w) => w.includes("Date de la pièce"))).toBe(false);
  });

  it("les compteurs ne se mélangent pas", async () => {
    const r = await extractFromDocument(doc("Facture FA-2026-014\nLomé, le 15 mars 2026\nTTC : 590 000\n"));
    const uncertain = r.fields.filter((f) => f.status === "uncertain");
    const read = r.fields.filter((f) => f.status === "read");
    expect(r.uncertainCount).toBe(uncertain.length);
    expect(r.readCount).toBe(read.length);
    expect(r.uncertainCount).toBeGreaterThan(0);
    // Ce qui est à confirmer n'est PAS illisible.
    expect(r.unreadableCount).toBe(r.fields.length - read.length - uncertain.length);
    expect(r.readCount + r.uncertainCount + r.unreadableCount).toBe(r.fields.length);
    // La pièce porte des données : elle est lisible.
    expect(r.readable).toBe(true);
  });
});

describe("P93 > une pièce dont tout est à confirmer n'est pas vide", () => {
  it("readable reste vrai, avec un compte honnête", async () => {
    const r = await extractFromDocument(doc("Lomé, le 15 janvier 2026\n"));
    expect(r.uncertainCount).toBeGreaterThan(0);
    expect(r.readable).toBe(true);
    expect(r.warnings.join(" ")).toContain("à confirmer");
  });

  it("une image scannée reste illisible et sans champ à confirmer", async () => {
    const r = await extractFromDocument(new File(["x"], "scan.png", { type: "image/png" }));
    expect(r.readable).toBe(false);
    expect(r.uncertainCount).toBe(0);
    expect(r.readCount).toBe(0);
  });
});

describe("P93 > les données de démonstration suivent la règle", () => {
  it("aucun champ de démo n'est « lu » sous le seuil", () => {
    const db = seedDatabase();
    let vus = 0;
    for (const d of db.documents) {
      for (const [cle, f] of Object.entries(d.extraction?.readability ?? {})) {
        vus++;
        if (f.confidence < 70) {
          expect(f.status, `${d.name} · ${cle} (${f.confidence} %)`).not.toBe("read");
        }
      }
    }
    expect(vus).toBeGreaterThan(5);
  });

  it("la démonstration montre au moins un champ à confirmer", () => {
    // Un état que la démo ne montre jamais est un état que personne ne connaît.
    const db = seedDatabase();
    const aConfirmer = db.documents.flatMap((d) =>
      Object.entries(d.extraction?.readability ?? {})
        .filter(([, f]) => f.status === "uncertain")
        .map(([cle]) => `${d.name} · ${cle}`),
    );
    expect(aConfirmer.length).toBeGreaterThan(0);
    expect(aConfirmer.join(" ")).toContain("Releve_Ecobank");
  });
});

describe("P93 > l'écran le dit aussi", () => {
  const src = lire("src/pages/Documents.tsx");

  it("le badge « À confirmer » existe et le compteur est affiché", () => {
    expect(src).toContain('uncertain: { tone: "amber", cle: "documents.lecture.uncertain"');
    expect(src).toContain("ocrResult.uncertainCount");
    expect(src).toContain('tr("documents.ocr.aConfirmer"');
  });
});
