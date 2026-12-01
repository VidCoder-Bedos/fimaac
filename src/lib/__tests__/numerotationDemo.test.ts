/**
 * P98 — Le dossier de démonstration ne s'ouvre pas sur des trous de numérotation.
 *
 * Le registre (point 18) laissait ce reste : « les **trous d'import** du seed
 * (ex. ACH 0106-0114) à expliquer pièce par pièce ».
 *
 * Mesure avant correction : le seed numérotait **toutes** les pièces avec un
 * compteur unique (`seq = 100`, incrémenté à chaque écriture, tous journaux
 * confondus). Les numéros étaient donc uniques globalement mais **troués dans
 * chaque journal** : 65 trous sur ACH (102 pièces), 64 sur BAQ, 53 sur IMM, 56
 * sur ODV, 71 sur PAI, 68 sur VTE — et le contrôle de numérotation, livré en
 * PR #20 pour exactement ce travail, les signalait à juste titre dans l'onglet
 * Écritures. Un dossier de démonstration qui s'ouvre sur 377 trous apprend au
 * nouvel utilisateur que les trous sont normaux.
 *
 * La règle du produit est pourtant écrite : `nextEntryNumber` reprend après le
 * plus grand numéro **du journal**. Le seed doit se comporter comme le produit.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { getDB, resetDB } from "../store";
import { auditNumbering, parseEntryNumber } from "../entryNumbering";
import type { JournalEntry } from "../types";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

const entreesDemo = () => {
  resetDB();
  const db = getDB();
  const company = db.companies[0];
  return {
    entries: db.entries.filter((e) => e.companyId === company.id),
    journals: db.journals.filter((j) => j.companyId === company.id),
  };
};

describe("P98 > la numérotation de la démonstration", () => {
  const { entries, journals } = entreesDemo();
  const audit = auditNumbering(entries, journals);

  it("aucune écriture n'est illisible ni dupliquée", () => {
    expect(audit.malformed).toEqual([]);
    expect(audit.duplicates).toEqual([]);
    expect(audit.ok).toBe(true);
  });

  it("aucun journal ne présente de trou", () => {
    expect(audit.gaps, `trous : ${JSON.stringify(audit.gaps)}`).toEqual([]);
  });

  it("chaque série générée commence à 1 et se suit sans interruption", () => {
    const generes = audit.counters.filter((c) => c.prefix !== "AC" && c.prefix !== "VT" && c.prefix !== "OD" && c.prefix !== "BQ" && c.prefix !== "SN");
    expect(generes.length).toBeGreaterThan(0);
    for (const c of generes) {
      expect(c.from, `${c.prefix}-${c.year}`).toBe(1);
      expect(c.to, `${c.prefix}-${c.year}`).toBe(c.count);
    }
  });

  it("une pièce importée garde son numéro d'origine (décision, pas oubli)", () => {
    const legacy = entries.map((e) => e.number).filter((n) => !/^(ACH|VTE|BAQ|PAI|IMM|ODV|CES|PRV|AMO|TVA|IMP|REG|CAP|EMP|ASS|STK|RAN|TRC|HAO)-\d{4}$/.test(n));
    expect(legacy.sort()).toEqual(["AC-0001", "AC-0002", "BQ-0001", "BQ-0002", "OD-0001", "SN-0001", "VT-0001"]);
  });
});

describe("P98 > la garde, vérifiée en échec", () => {
  it("le compteur global d'avant produisait des trous — cas fabriqué", () => {
    const { entries } = entreesDemo();
    // On rejoue l'ancienne règle : un seul compteur pour tous les journaux.
    let seq = 100;
    const renumerotees: JournalEntry[] = entries.map((e) => {
      const code = /^([A-Z]+)-/.exec(e.number)?.[1] ?? "ODV";
      seq += 1;
      return { ...e, number: `${code}-${String(seq).padStart(4, "0")}` };
    });
    const audit = auditNumbering(renumerotees);
    expect(audit.gaps.length).toBeGreaterThan(0);
    expect(audit.gaps.reduce((s, g) => s + g.missing.length, 0)).toBeGreaterThan(300);
  });

  it("un numéro manquant est bien vu comme un trou", () => {
    const { entries } = entreesDemo();
    const ampute = entries.filter((e) => e.number !== "ACH-0002");
    const audit = auditNumbering(ampute);
    expect(audit.gaps).toEqual([{ prefix: "ACH", year: audit.gaps[0].year, missing: [2] }]);
  });
});

describe("P98 > la règle est écrite dans le seed", () => {
  const src = lire("src/lib/seed.ts");

  it("les numéros viennent d'une séquence par journal", () => {
    expect(src).toContain("const sequences = new Map<string, number>();");
    expect(src).toContain("const suite = (sequences.get(code) ?? 0) + 1;");
    expect(src).toContain("sequences.set(code, suite);");
  });

  it("plus de compteur global : un seul, celui du produit", () => {
    expect(src).not.toMatch(/let seq = \d+;/);
    expect(src).not.toContain("String(seq).padStart");
  });

  it("une pièce générée porte le code de son journal", () => {
    const { entries, journals } = entreesDemo();
    const codeDe = new Map(journals.map((j) => [j.id, j.code]));
    const importees = new Set(["AC-0001", "AC-0002", "BQ-0001", "BQ-0002", "OD-0001", "SN-0001", "VT-0001"]);
    const ecarts = entries
      .filter((e) => !importees.has(e.number))
      .filter((e) => parseEntryNumber(e.number).prefix !== codeDe.get(e.journalId))
      .map((e) => `${e.number} (journal ${codeDe.get(e.journalId)})`);
    expect(ecarts, `préfixe incohérent :\n${ecarts.join("\n")}`).toEqual([]);
  });
});
