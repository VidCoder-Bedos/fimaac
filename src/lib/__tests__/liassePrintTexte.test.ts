import { describe, expect, it } from "vitest";
import { NOTE_MODULES } from "../notes";
import { buildTafire } from "../tafire";
import { buildStatements, runChecks, type BalanceRow } from "../liasse";
import { texteLiasseImprimee } from "../liassePrintTexte";

const ligne = (code: string, debit: number, credit: number): BalanceRow => ({ code, label: code, debit, credit });

describe("P208 > les textes des moteurs restent des données inchangées", () => {
  it("traduit les titres de toutes les notes connues", () => {
    expect(NOTE_MODULES.length).toBeGreaterThanOrEqual(38);
    for (const note of NOTE_MODULES) {
      expect(texteLiasseImprimee(note.title), note.code).toBe(note.title);
      expect(texteLiasseImprimee(note.title, "en"), note.code).not.toBe(note.title);
    }
  });

  it("traduit les zones, flux et raison du TAFIRE sans changer les chiffres", () => {
    const opening = [ligne("521", 100, 0), ligne("101", 0, 100)];
    const t = buildTafire(opening, opening);
    const labels = t.zones.flatMap((z) => [z.label, ...z.fluxes.map((f) => f.label)]);
    expect(labels).toHaveLength(8);
    for (const label of labels) expect(texteLiasseImprimee(label, "en"), label).not.toBe(label);
    expect(t.tresorerieOuverture).toBe(100);
    const unavailable = buildTafire(null, opening);
    expect(unavailable.available).toBe(false);
    expect(texteLiasseImprimee(unavailable.reason!, "en")).toContain("Prior-year trial balance not imported");
  });

  it("traduit les contrôles connus, y compris un compte non rattaché", () => {
    const statement = buildStatements([]);
    statement.nonMappes = [{ code: "999999", solde: 100 }];
    const checks = runChecks(statement);
    for (const check of checks) {
      expect(texteLiasseImprimee(check.title, "en"), check.id).not.toBe(check.title);
      expect(texteLiasseImprimee(check.detail, "en"), check.id).not.toBe(check.detail);
      expect(texteLiasseImprimee(check.sheet, "en"), check.id).not.toBe(check.sheet);
    }
    const unmapped = checks.find((c) => c.id === "unmapped")!;
    expect(texteLiasseImprimee(unmapped.detail, "en")).toContain("999999");
    expect(unmapped.status).toBe("blocking");
  });

  it("préserve un texte inconnu et les langues non prises en charge", () => {
    const texte = "Observation libre : contrôle spécial";
    expect(texteLiasseImprimee(texte, "en")).toBe(texte);
    expect(texteLiasseImprimee("Bilan", "de" as never)).toBe("Bilan");
  });
});
