/**
 * P99 — La démonstration rattache chaque pièce au mois qu'elle porte.
 *
 * Le registre (point 7, « historique ») promet que l'héritage d'une écriture
 * est contrôlé : `auditFiscalYearPlacement` (P76) nomme les pièces dont la
 * période ne contient pas la date. Le dossier de démonstration était le premier
 * à l'enfreindre.
 *
 * Mesure avant correction : **102 pièces sur 102** rattachées à janvier
 * (`periods[0]`), alors que leurs dates couvrent les douze mois. L'onglet
 * Clôture affichait donc 102 écritures en janvier et 0 ailleurs, et le contrôle
 * d'héritage signalait **90** pièces « période 2026-01 » pour des écritures de
 * février à décembre.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { getDB, resetDB } from "../store";
import { auditFiscalYearPlacement } from "../periods";
import type { JournalEntry } from "../types";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

const demo = () => {
  resetDB();
  const db = getDB();
  const company = db.companies[0];
  return {
    entries: db.entries.filter((e) => e.companyId === company.id),
    periods: db.periods.filter((p) => p.companyId === company.id),
    fiscalYears: db.fiscalYears.filter((f) => f.companyId === company.id),
  };
};

describe("P99 > le placement des pièces de démonstration", () => {
  const { entries, periods, fiscalYears } = demo();

  it("aucune pièce n'est mal rattachée", () => {
    const audit = auditFiscalYearPlacement(entries, fiscalYears, periods);
    expect(audit.anomalies, `anomalies : ${JSON.stringify(audit.anomalies.slice(0, 5))}`).toEqual([]);
    expect(audit.ok).toBe(true);
    expect(audit.wrongPeriod).toBe(0);
    expect(audit.wrongFiscalYear).toBe(0);
    expect(audit.unassigned).toBe(0);
  });

  it("la période de chaque pièce contient sa date", () => {
    const parId = new Map(periods.map((p) => [p.id, p]));
    const fautives = entries.filter((e) => {
      const p = parId.get(e.periodId);
      return !p || !(p.startDate <= e.date && e.date <= p.endDate);
    });
    expect(fautives.map((e) => `${e.number} (${e.date})`)).toEqual([]);
  });

  it("les écritures se répartissent sur les douze mois, pas sur janvier seul", () => {
    const parPeriode = periods.map((p) => entries.filter((e) => e.periodId === p.id).length);
    expect(parPeriode.filter((n) => n > 0).length).toBeGreaterThanOrEqual(10);
    expect(Math.max(...parPeriode)).toBeLessThan(entries.length / 2);
    expect(parPeriode.reduce((s, n) => s + n, 0)).toBe(entries.length);
  });
});

describe("P99 > la garde, vérifiée en échec", () => {
  it("l'état d'avant — tout en janvier — produisait des dizaines d'anomalies", () => {
    const { entries, periods, fiscalYears } = demo();
    const janvier = periods[0];
    const commeAvant: JournalEntry[] = entries.map((e) => ({ ...e, periodId: janvier.id }));
    const audit = auditFiscalYearPlacement(commeAvant, fiscalYears, periods);
    expect(audit.ok).toBe(false);
    expect(audit.anomalies.length).toBeGreaterThan(50);
  });

  it("une seule pièce déplacée est nommée, et elle seule", () => {
    const { entries, periods, fiscalYears } = demo();
    const cible = entries.find((e) => e.date.slice(0, 7) === "2026-07")!;
    const deplacees = entries.map((e) => (e.id === cible.id ? { ...e, periodId: periods[0].id } : e));
    const audit = auditFiscalYearPlacement(deplacees, fiscalYears, periods);
    expect(audit.anomalies).toHaveLength(1);
    expect(audit.anomalies[0].number).toBe(cible.number);
    expect(audit.wrongPeriod).toBe(1);
  });
});

describe("P99 > la règle est écrite dans le seed", () => {
  const src = lire("src/lib/seed.ts");

  it("une seule fonction décide de la période d'une pièce", () => {
    expect(src).toContain("const periodeDeLaDate = (date: string): AccountingPeriod =>");
    expect(src).toContain("periodId: periodeDeLaDate(date).id");
  });

  it("plus aucune pièce n'est rattachée d'office à la première période", () => {
    expect(src).not.toContain("periodId: periods[0].id");
  });

  it("une période mensuelle couvre tout le mois (pas le 28)", () => {
    const { periods } = demo();
    const fautives = periods.filter((p) => {
      const dernier = new Date(p.year, p.month, 0).getDate();
      return !p.endDate.endsWith(`-${String(dernier).padStart(2, "0")}`);
    });
    expect(fautives.map((p) => `${p.label} → ${p.endDate}`)).toEqual([]);
  });
});
