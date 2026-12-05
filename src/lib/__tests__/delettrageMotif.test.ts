import { beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { getDB, resetDB, attendreMutations } from "../store";
import { letterLines, unletterLines } from "../actions";
import { datesDeLettrageParLigne, refsTrace, resumerDelettrage, texteSansRefs } from "../lettrageTrace";

const sleep = () => attendreMutations();
const lire = (p: string) => readFileSync(p, "utf8");

/** Une ligne validée d'une période ouverte, seule sur sa ligne. */
function ligne(n = 0) {
  const db = getDB();
  const entree = db.entries.find((e) => e.status === "validated" && e.lines.length > n)!;
  return { entryId: entree.id, lineId: entree.lines[n].id, entree };
}

/**
 * P176 — un délettrage dit pourquoi, et un lettrage refait porte sa dernière date.
 *
 * Le délettrage était le seul geste du dossier qui **retirait** un état comptable
 * sans dire pourquoi — et deux gestes nuls passaient pour des succès (viser une
 * ligne jamais lettrée, ou une liste vide : `ok: true`, zéro trace).
 */
describe("P176 — un délettrage dit pourquoi", () => {
  beforeEach(() => {
    resetDB();
  });

  it("sans motif, le délettrage est refusé et n'écrit rien", async () => {
    const l = ligne();
    expect(letterLines([l], "A").ok).toBe(true);
    await sleep();
    const avant = getDB().auditLogs.length;
    for (const motif of ["", "   ", "ok"]) {
      const r = unletterLines([l], motif);
      expect(r.ok).toBe(false);
      expect(r.error).toContain("doit dire son motif");
    }
    await sleep();
    expect(getDB().auditLogs.length).toBe(avant);
    expect(getDB().entries.find((e) => e.id === l.entryId)!.lines.find((x) => x.id === l.lineId)!.letter).toBe("A");
  });

  it("avec un motif, la ligne est rendue ouverte et la trace le cite", async () => {
    const l = ligne();
    letterLines([l], "A");
    await sleep();
    expect(unletterLines([l], "  erreur de code  ").ok).toBe(true);
    await sleep();
    const trace = getDB().auditLogs[0]!;
    expect(trace.action).toBe("UNLETTER");
    expect(trace.after).toContain("— motif : erreur de code");
    // Le motif est nettoyé (pas d'espaces autour) et vient **avant** le marqueur.
    const texte = String(trace.after);
    expect(texte).toContain(" · lignes: ");
    expect(texte.indexOf("motif")).toBeLessThan(texte.indexOf(" · lignes: "));
    // `before` dit ce qui existait : les lignes étaient lettrées sous ce code.
    expect(String(trace.before)).toContain("1 ligne(s) lettrées : A");
    expect(getDB().entries.find((e) => e.id === l.entryId)!.lines.find((x) => x.id === l.lineId)!.letter ?? null).toBeNull();
  });

  it("la trace reste lisible et ses identifiants restent lisibles par la machine", async () => {
    const l = ligne();
    letterLines([l], "Z");
    await sleep();
    unletterLines([l], "lettrage posé sur la mauvaise facture");
    await sleep();
    const trace = getDB().auditLogs[0]!;
    expect(refsTrace(trace)).toEqual([{ entryId: l.entryId, lineId: l.lineId }]);
    expect(texteSansRefs(trace.after)).toBe("1 ligne(s) délettrée(s) : Z — motif : lettrage posé sur la mauvaise facture");
  });

  it("le résumé seul porte le motif, et l'omet quand il n'y en a pas", () => {
    const refs = [{ entryId: "e1", lineId: "l1" }];
    expect(resumerDelettrage("A", refs)).toBe("1 ligne(s) délettrée(s) : A · lignes: e1:l1");
    expect(resumerDelettrage("A", refs, "  ")).toBe("1 ligne(s) délettrée(s) : A · lignes: e1:l1");
    expect(resumerDelettrage("A", refs, "doublon")).toBe("1 ligne(s) délettrée(s) : A — motif : doublon · lignes: e1:l1");
  });

  it("délettrer une ligne jamais lettrée est refusé nommément, sans trace", async () => {
    const l = ligne();
    const avant = getDB().auditLogs.length;
    const r = unletterLines([l], "je tente quand même");
    await sleep();
    expect(r.ok).toBe(false);
    expect(r.error).toContain("aucune de ces lignes n'est lettrée");
    expect(getDB().auditLogs.length).toBe(avant);
  });

  it("un lot mixte ne traite que les lignes lettrées, et trace le compte juste", async () => {
    const a = ligne(0);
    const b = ligne(1);
    letterLines([a], "M");
    await sleep();
    expect(unletterLines([a, b], "moitié du lot").ok).toBe(true);
    await sleep();
    const trace = getDB().auditLogs[0]!;
    expect(trace.after).toContain("1 ligne(s) délettrée(s) : M — motif : moitié du lot");
    expect(refsTrace(trace)).toEqual([{ entryId: a.entryId, lineId: a.lineId }]);
    const bLigne = getDB().entries.find((e) => e.id === b.entryId)!.lines.find((x) => x.id === b.lineId)!;
    expect(bLigne.letter ?? null).toBeNull();
  });

  it("après délettrage puis relettrage, la ligne porte le nouveau code et deux traces de lettrage", async () => {
    const l = ligne();
    letterLines([l], "A");
    await sleep();
    unletterLines([l], "mauvais code");
    await sleep();
    letterLines([l], "B");
    await sleep();
    // Le seed porte ses propres traces de lettrage : on ne compte que les nôtres.
    const logs = getDB().auditLogs
      .filter((x) => x.action === "LETTER" || x.action === "UNLETTER")
      .filter((x) => refsTrace(x).some((r) => r.lineId === l.lineId));
    expect(logs.filter((x) => x.action === "LETTER")).toHaveLength(2);
    expect(logs.filter((x) => x.action === "UNLETTER")).toHaveLength(1);
    const ligneFinale = getDB().entries.find((e) => e.id === l.entryId)!.lines.find((x) => x.id === l.lineId)!;
    expect(ligneFinale.letter).toBe("B");
    expect(ligneFinale.letteredAmount).toBeNull();
  });

  it("la date de lettrage d'une ligne relettrée est la plus récente, pas la première", () => {
    const trace = (action: "LETTER" | "UNLETTER", jour: string) => ({
      id: `log-${action}-${jour}`,
      userId: "u",
      organizationId: "o",
      action,
      entity: "JournalEntryLine",
      entityId: "A",
      before: null,
      after: action === "LETTER" ? "1 ligne(s) lettrées : A · lignes: e1:l1" : "1 ligne(s) délettrée(s) : A — motif : erreur · lignes: e1:l1",
      ip: "127.0.0.1",
      createdAt: `${jour}T09:00:00.000Z`,
    });
    // Le journal est stocké du plus récent au plus ancien : cet ordre ne doit
    // rien décider — c'est la date qui tranche.
    const logs = [trace("LETTER", "2026-03-12"), trace("UNLETTER", "2026-03-05"), trace("LETTER", "2026-03-02")] as never;
    expect(datesDeLettrageParLigne(logs).get("e1:l1")).toBe("2026-03-12");
  });

  it("la démonstration délettre avec son motif, et l'écran le demande", () => {
    expect(getDB().auditLogs.some((l) => l.action === "UNLETTER" && String(l.after).includes("— motif : "))).toBe(true);
    const page = lire("src/pages/Accounting.tsx");
    expect(page).toContain("title=\"Délettrer — motif requis\"");
    expect(page).toContain('aria-label="Motif du délettrage"');
    expect(page).toContain("unletterLines(targets, motif)");
  });
});
