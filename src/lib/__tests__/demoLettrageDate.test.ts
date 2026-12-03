/**
 * P160 — Le lettrage de la démonstration est daté comme un vrai.
 *
 * La P152 avait lettré deux paires de pièces dans le dossier de démonstration en
 * écrivant directement sur les lignes (`letter`, `letteredAmount`) : rien ne
 * disait **quand** ni **par qui**. Mesure avant d'écrire, sur l'export FEC du
 * dossier démo :
 *
 *   « 4 ligne(s) lettrée(s) ; 0 datée(s) … 4 sans date (code réutilisé ou
 *   historique) — le code est exporté, la date reste vide. »
 *
 * La démonstration produisait donc elle-même l'écart qu'elle prétend expliquer.
 * Un lettrage réel écrit une trace `LETTER` qui nomme ses lignes (P138) ; la
 * démonstration fait désormais pareil, à la date du règlement qui solde la pièce.
 */
import { describe, expect, it } from "vitest";
import { seedDatabase } from "../seed";
import { buildFec, fecScopeFromFiscalYear } from "../fec";
import { resolveLetteringDates } from "../fecDates";
import { resumerLettrage, texteSansRefs } from "../lettrageTrace";

const db = seedDatabase();
const company = db.companies[0];
const lignesLettrees = db.entries
  .filter((e) => e.companyId === company.id)
  .flatMap((e) => e.lines.filter((l) => l.letter).map((l) => ({ entry: e, ligne: l })));

const fec = () => {
  const fy = db.fiscalYears.find((f) => f.companyId === company.id);
  return buildFec(
    db.entries.filter((e) => e.companyId === company.id),
    db.journals,
    db.accounts,
    db.tiers,
    fy ? fecScopeFromFiscalYear(fy) : null,
    db.auditLogs,
  );
};
const lignesFec = () => fec().content.split(/\r?\n/).slice(1);

/** Retrouve la ligne FEC d'une pièce sur un compte donné. */
const ligneFec = (piece: string, compte: string) =>
  lignesFec()
    .map((l) => l.split("|")) // le FEC sépare ses colonnes par « | » (fec.ts)
    .find((c) => c[8] === piece && c[4] === compte);

describe("P160 — la démonstration trace son lettrage", () => {
  it("deux paires lettrées, quatre lignes — c'est le point de départ", () => {
    expect(lignesLettrees).toHaveLength(4);
    expect([...new Set(lignesLettrees.map((l) => l.ligne.letter))].sort()).toEqual(["A", "P"]);
  });

  it("chaque paire porte une trace d'audit LETTER qui la nomme", () => {
    // Depuis P163 la démonstration lettre aussi la paire `D`, qu'elle défait
    // ensuite : trois lettrages, dont deux restent posés.
    const traces = db.auditLogs.filter((l) => l.action === "LETTER");
    expect(traces).toHaveLength(3);
    expect(traces.map((t) => t.entityId).sort()).toEqual(["A", "D", "P"]);
    for (const t of traces) {
      // P138 — la trace dit *quoi*, pas seulement *combien*.
      expect(t.entity).toBe("JournalEntryLine");
      expect(t.after).toContain("lignes: ");
      expect(t.before).toBeNull();
      expect(t.ip).toBe("127.0.0.1");
      expect(t.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    }
  });

  it("la trace nomme exactement les lignes lettrées, sans doublon", () => {
    for (const code of ["A", "P"]) {
      const trace = db.auditLogs.find((l) => l.action === "LETTER" && l.entityId === code)!;
      const refs = lignesLettrees.filter((l) => l.ligne.letter === code).map((l) => `${l.entry.id}:${l.ligne.id}`);
      expect(trace.after).toBe(resumerLettrage(code, refs.map((r) => {
        const [entryId, lineId] = r.split(":");
        return { entryId, lineId };
      })));
    }
  });

  it("le journal d'audit montre le geste sans les identifiants machine", () => {
    const trace = db.auditLogs.find((l) => l.action === "LETTER" && l.entityId === "A")!;
    expect(texteSansRefs(trace.after)).toBe("2 ligne(s) lettrées : A");
  });

  it("chaque code a une date unique : la date du règlement qui solde la pièce", () => {
    const dates = resolveLetteringDates(db.auditLogs);
    expect(dates.codesAmbigus).toEqual([]);
    const dateDe = (code: string) => {
      const trace = db.auditLogs.find((l) => l.action === "LETTER" && l.entityId === code)!;
      return trace.createdAt.slice(0, 10);
    };
    expect(dates.dates.get("A")).toBe(dateDe("A"));
    expect(dates.dates.get("P")).toBe(dateDe("P"));
    expect(dates.dates.get("A")).toBe("2026-01-28"); // date du règlement VIR-20252
    expect(dates.dates.get("P")).toBe("2026-01-25"); // date du règlement VIR-20251
  });
});

describe("P160 — l'export FEC porte la date de lettrage de la démonstration", () => {
  it("chaque ligne lettrée sort avec son code **et** sa date", () => {
    const attendues = [
      { piece: "FAC-1001", compte: "4111", lettre: "A", dateLet: "20260128" },
      { piece: "VIR-20252", compte: "4111", lettre: "A", dateLet: "20260128" },
      { piece: "FF-5050", compte: "4011", lettre: "P", dateLet: "20260125" },
      { piece: "VIR-20251", compte: "4011", lettre: "P", dateLet: "20260125" },
    ];
    for (const a of attendues) {
      const c = ligneFec(a.piece, a.compte);
      expect(c, `${a.piece} / ${a.compte} absente du FEC`).toBeDefined();
      expect(c![13], `EcritureLet de ${a.piece}`).toBe(a.lettre);
      expect(c![14], `DateLet de ${a.piece}`).toBe(a.dateLet);
    }
  });

  it("le contrôle du FEC ne se plaint plus d'une date manquante", () => {
    const controle = fec().controls.find((c) => c.id === "lettrage")!;
    expect(controle.detail).toContain("4 ligne(s) lettrée(s) ; 4 datée(s)");
    expect(controle.detail).toContain("chaque ligne lettrée porte sa date de lettrage");
    expect(controle.detail).not.toContain("la date reste vide");
    expect(controle.level).toBe("ok");
  });

  it("la réserve « la date reste vide » est réservée aux lignes qui en manquent", () => {
    // Contrôle négatif : sans les traces, le FEC doit retrouver son avertissement.
    const sansTraces = buildFec(
      db.entries.filter((e) => e.companyId === company.id),
      db.journals,
      db.accounts,
      db.tiers,
      db.fiscalYears.find((f) => f.companyId === company.id)
        ? fecScopeFromFiscalYear(db.fiscalYears.find((f) => f.companyId === company.id)!)
        : null,
      db.auditLogs.filter((l) => l.action !== "LETTER"),
    );
    const controle = sansTraces.controls.find((c) => c.id === "lettrage")!;
    expect(controle.detail).toContain("0 datée(s)");
    expect(controle.detail).toContain("la date reste vide");
    expect(controle.level).toBe("warning");
  });
});
