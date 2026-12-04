import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { seedDatabase } from "../seed";
import { texteSansRefs, refsTrace } from "../lettrageTrace";
import { buildFec, fecScopeFromFiscalYear } from "../fec";

const lire = (p: string) => readFileSync(p, "utf8");

const demo = () => {
  const db = seedDatabase();
  const company = db.companies[0];
  const fy = db.fiscalYears.find((f) => f.companyId === company.id);
  const fec = buildFec(
    db.entries.filter((e) => e.companyId === company.id),
    db.journals,
    db.accounts,
    db.tiers,
    fy ? fecScopeFromFiscalYear(fy) : null,
    db.auditLogs,
  );
  return { db, company, fec };
};

/** Trois traces de lettrage, dont un délettrage : la démo montre les deux gestes. */
const tracesDeLettrage = () => demo().db.auditLogs.filter((l) => l.action === "LETTER" || l.action === "UNLETTER");

describe("P163 — la démonstration montre aussi un délettrage", () => {
  it("porte une trace LETTER et une trace UNLETTER, du même code", () => {
    const traces = tracesDeLettrage();
    const codes = new Map(traces.map((t) => [`${t.action}:${t.entityId}`, t]));
    expect(codes.has("LETTER:D")).toBe(true);
    expect(codes.has("UNLETTER:D")).toBe(true);
    expect(codes.get("UNLETTER:D")!.entity).toBe("JournalEntryLine");
    expect(codes.get("UNLETTER:D")!.before).toBeNull();
    expect(codes.get("UNLETTER:D")!.ip).toBe("127.0.0.1");
  });

  it("le délettrage vient après le lettrage : on défait ce qui a été fait", () => {
    const traces = tracesDeLettrage().filter((t) => t.entityId === "D");
    const lettrage = traces.find((t) => t.action === "LETTER")!;
    const delettrage = traces.find((t) => t.action === "UNLETTER")!;
    expect(lettrage.createdAt).toBe("2026-01-20T10:30:00.000Z");
    expect(delettrage.createdAt).toBe("2026-01-27T10:30:00.000Z");
    expect(delettrage.createdAt > lettrage.createdAt).toBe(true);
  });

  it("les deux traces nomment les mêmes deux lignes, en clair", () => {
    const traces = tracesDeLettrage().filter((t) => t.entityId === "D");
    const lettrage = traces.find((t) => t.action === "LETTER")!;
    const delettrage = traces.find((t) => t.action === "UNLETTER")!;
    expect(texteSansRefs(lettrage.after)).toBe("2 ligne(s) lettrées : D");
    // P176 — la démonstration délettre désormais **avec** son motif.
    expect(texteSansRefs(delettrage.after)).toBe("2 ligne(s) délettrée(s) : D — motif : lettrage posé sur la mauvaise facture");
    expect(refsTrace(lettrage)).toHaveLength(2);
    expect(refsTrace(lettrage).map((r) => `${r.entryId}:${r.lineId}`)).toEqual(
      refsTrace(delettrage).map((r) => `${r.entryId}:${r.lineId}`),
    );
  });

  it("le délettrage laisse les deux lignes ouvertes : c'est tout son objet", () => {
    const { db } = demo();
    const lignes = db.entries
      .filter((e) => e.reference === "LOY-202601" || e.reference === "VIR-202601")
      .flatMap((e) => e.lines.filter((l) => l.accountId === "4011").map((l) => ({ ref: e.reference, ligne: l })));
    expect(lignes.length).toBeGreaterThanOrEqual(2);
    for (const { ligne } of lignes) {
      expect(ligne.letter ?? null).toBeNull();
      expect(ligne.letteredAmount ?? null).toBeNull();
    }
  });

  it("la paire délettrée est équilibrée : le geste ne déplaçait aucun chiffre", () => {
    const { db } = demo();
    const montant = (ref: string) => {
      const e = db.entries.find((x) => x.reference === ref)!;
      const l = e.lines.find((x) => x.accountId === "4011")!;
      return { debit: l.debit, credit: l.credit };
    };
    const loyer = montant("LOY-202601");
    const reglement = montant("VIR-202601");
    expect(loyer.credit - loyer.debit).toBe(reglement.debit - reglement.credit);
  });

  it("le FEC n'exporte ni code ni date pour ces lignes — elles ne sont plus lettrées", () => {
    const { fec } = demo();
    const iE = fec.header.indexOf("EcritureLet");
    const iD = fec.header.indexOf("DateLet");
    const iNum = fec.header.indexOf("EcritureNum");
    const lignes = fec.content
      .split("\n")
      .slice(1)
      .map((l) => l.split("|"))
      .filter((c) => c[iNum] === "ACH-0001" || c[iNum] === "BAQ-0002");
    expect(lignes.length).toBeGreaterThan(0);
    for (const c of lignes) {
      expect(c[iE]).toBe("");
      // Le lettrage de démonstration `D` a nommé ces lignes, mais elles sont
      // ouvertes : aucune date de lettrage ne doit sortir au FEC.
      expect(c[iD]).toBe("");
    }
  });

  it("le contrôle du lettrage ne voit toujours que les quatre lignes réellement lettrées", () => {
    const { fec } = demo();
    const controle = fec.controls.find((c) => c.id === "lettrage")!;
    expect(controle.level).toBe("ok");
    expect(controle.detail).toContain("4 ligne(s) lettrée(s)");
    expect(controle.detail).toContain("chaque ligne lettrée porte sa date de lettrage");
  });

  it("la démonstration est branchée dans le seed (garde de source)", () => {
    const seed = lire("src/lib/seed.ts");
    expect(seed).toContain('delettrer("LOY-202601", "VIR-202601", "4011", "D", 7)');
    // Le geste inverse défait la lettre : sans quoi la démo mentirait sur l'état.
    expect(seed).toContain("l.letter = null;");
  });
});
