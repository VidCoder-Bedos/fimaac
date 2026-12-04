import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { historiqueParCode, phraseCodeRepris, phraseEvenement, reprisesDuCode } from "../historiqueLettrage";
import { motifTrace, nombreLignesTrace, resumerDelettrage, resumerLettrage } from "../lettrageTrace";
import type { AuditLog } from "../types";

const lire = (p: string) => readFileSync(p, "utf8");
/** L'historique d'un code, par la porte que l'écran utilise. */
const hist = (logs: AuditLog[], code: string) => historiqueParCode(logs).get(code) ?? [];
const ref = (entryId: string, lineId: string) => ({ entryId, lineId });

let seq = 0;
const log = (over: Partial<AuditLog>): AuditLog => ({
  id: `log-${++seq}`,
  userId: "u1",
  organizationId: "o1",
  action: "LETTER",
  entity: "JournalEntryLine",
  entityId: "A",
  before: null,
  after: null,
  ip: "127.0.0.1",
  createdAt: "2026-03-12T09:00:00.000Z",
  ...over,
});

/**
 * P183 — l'historique d'un code de lettrage se lit là où on le délettre.
 *
 * Reste nommé par la P176 : l'écran de lettrage montrait un code, ses lignes et
 * son solde, jamais son passé. Un code repris après délettrage ressemblait à un
 * lettrage neuf, et le motif exigé ne se relisait qu'en texte brut dans le
 * journal d'audit.
 */
describe("P183 — l'historique d'un code de lettrage", () => {
  it("raconte lettrage puis délettrage, du plus récent au plus ancien", () => {
    // Dans l'ordre du journal (le plus ancien d'abord) : c'est la lecture qui
    // remet le plus récent en tête.
    const logs = [
      log({
        createdAt: "2026-03-12T09:00:00.000Z",
        after: resumerLettrage("A", [ref("e1", "l1"), ref("e2", "l2")]),
      }),
      log({
        action: "UNLETTER",
        createdAt: "2026-04-02T10:00:00.000Z",
        after: resumerDelettrage("A", [ref("e1", "l1")], "code erroné"),
      }),
    ];
    const h = hist(logs, "A");
    expect(h.map((e) => e.geste)).toEqual(["delettrage", "lettrage"]);
    expect(h[0]!.motif).toBe("code erroné");
    expect(h[0]!.jour).toBe("2026-04-02");
    expect(h[1]!.lignes).toBe(2);
    expect(h[1]!.motif).toBeUndefined();
  });

  it("compte les lignes même sur une trace d'avant la P138, sans désignation", () => {
    const vieille = log({ entityId: "B", after: "3 ligne(s) lettrées : B" });
    expect(hist([vieille], "B")[0]!.lignes).toBe(3);
    expect(nombreLignesTrace(vieille)).toBe(3);
  });

  it("ne mélange pas deux codes, ni les autres gestes", () => {
    const logs = [
      log({ entityId: "A", after: resumerLettrage("A", [ref("e1", "l1")]) }),
      log({ entityId: "B", after: resumerLettrage("B", [ref("e2", "l2")]) }),
      log({ action: "ENTRY_POST", entityId: "A", after: "écriture validée" }),
    ];
    expect(hist(logs, "A")).toHaveLength(1);
    expect(hist(logs, "B")).toHaveLength(1);
    expect([...historiqueParCode(logs).keys()]).toEqual(["A", "B"]);
  });

  it("un code vide ne raconte rien", () => {
    expect(hist([log({})], "")).toEqual([]);
    expect(historiqueParCode([]).size).toBe(0);
  });

  it("un code repris le dit, avec le nombre de reprises", () => {
    const logs = [
      log({ createdAt: "2026-01-05T09:00:00.000Z", after: resumerLettrage("A", [ref("e1", "l1")]) }),
      log({
        action: "UNLETTER",
        createdAt: "2026-02-05T09:00:00.000Z",
        after: resumerDelettrage("A", [ref("e1", "l1")], "erreur"),
      }),
      log({ createdAt: "2026-03-05T09:00:00.000Z", after: resumerLettrage("A", [ref("e3", "l3")]) }),
    ];
    expect(reprisesDuCode(logs, "A")).toBe(2);
    expect(phraseCodeRepris(logs, "A")).toBe(
      "Ce code a déjà servi 2 fois : son historique dit chaque lettrage et chaque délettrage.",
    );
    expect(phraseCodeRepris(logs.slice(0, 1), "A")).toBeNull();
  });

  it("le motif se relit sans connaître l'ordre de la trace", () => {
    expect(motifTrace(resumerDelettrage("A", [ref("e1", "l1")], "doublon de facture"))).toBe("doublon de facture");
    expect(motifTrace(resumerDelettrage("A", [ref("e1", "l1")]))).toBeNull();
    expect(motifTrace(resumerLettrage("A", [ref("e1", "l1")]))).toBeNull();
    expect(motifTrace(resumerDelettrage("A", [ref("e1", "l1")], "erreur"))).not.toContain("lignes:");
  });

  it("la phrase d'un événement se lit d'un coup d'œil", () => {
    expect(phraseEvenement({ code: "A", geste: "lettrage", jour: "2026-03-12", lignes: 2 }))
      .toBe("12/03/2026 · lettrage de 2 lignes");
    expect(phraseEvenement({ code: "A", geste: "delettrage", jour: "2026-04-02", lignes: 1, motif: "code erroné" }))
      .toBe("02/04/2026 · délettrage de 1 ligne — motif : code erroné");
    expect(phraseEvenement({ code: "A", geste: "lettrage", jour: "", lignes: 1 }))
      .toBe("date inconnue · lettrage de 1 ligne");
  });

  it("une trace non datable reste dans l'historique, sans date inventée", () => {
    const h = hist([log({ createdAt: "pas-une-date" })], "A");
    expect(h).toHaveLength(1);
    expect(h[0]!.jour).toBe("");
    expect(phraseEvenement(h[0]!)).toContain("date inconnue");
  });

  it("l'écran de lettrage offre l'historique du code, là où il le délettre", () => {
    const page = lire("src/pages/Accounting.tsx");
    expect(page).toContain("historiqueParCode(db.auditLogs)");
    expect(page).toContain("phraseCodeRepris(db.auditLogs");
    expect(page).toContain("code repris");
    expect(page).toContain("Aucune trace pour ce code");
  });
});
