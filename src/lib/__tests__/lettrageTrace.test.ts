/**
 * P138 — Une trace de lettrage nomme ses lignes.
 *
 * La P62 datait le lettrage par son **code** : « N ligne(s) lettrées : A ».
 * Deux trous en découlaient, tous deux mesurés ici :
 *   - un code réutilisé (deux comptes, ou reprise après délettrage) ne datait
 *     plus **aucune** ligne, alors que l'audit savait lesquelles ;
 *   - `unletterLines` n'écrivait aucune trace : un EcritureLet disparaissait du
 *     FEC sans que le journal d'audit en dise un mot.
 */
import { describe, expect, it } from "vitest";
import { buildFec } from "../fec";
import { datesDeLettrageParLigne, refsTrace, resumerDelettrage, resumerLettrage, texteSansRefs } from "../lettrageTrace";
import type { Account, AuditLog, JournalEntry } from "../types";
import { getDB, resetDB } from "../store";
import { seedDatabase } from "../seed";
import { letterLines, unletterLines } from "../actions";

const accounts = [
  { code: "411", label: "Clients", postable: true } as unknown as Account,
  { code: "701", label: "Ventes", postable: true } as unknown as Account,
];
const journals = [{ id: "j1", code: "VE", type: "sales" }];

const line = (o: Partial<JournalEntry["lines"][number]>) =>
  ({ accountId: "411", debit: 0, credit: 0, label: "", taxCode: null, thirdPartyId: null, analytic: null, ...o }) as JournalEntry["lines"][number];

const entry = (id: string, lines: JournalEntry["lines"]): JournalEntry =>
  ({
    id,
    number: `VE-${id}`,
    journalId: "j1",
    companyId: "c1",
    date: "2026-03-05",
    label: "Facture",
    reference: `F-${id}`,
    status: "validated",
    updatedAt: "2026-09-30T10:00:00.000Z",
    lines,
  }) as unknown as JournalEntry;

let seq = 0;
const log = (o: Partial<AuditLog>): AuditLog =>
  ({
    id: `l${++seq}`,
    userId: "u1",
    organizationId: "o1",
    action: "LETTER",
    entity: "JournalEntryLine",
    entityId: "A",
    before: null,
    after: "2 ligne(s) lettrées : A",
    ip: "127.0.0.1",
    createdAt: "2026-05-04T11:00:00.000Z",
    ...o,
  }) as AuditLog;

const dateLet = (r: ReturnType<typeof buildFec>, row = 0) => r.rows[row][14];
const controle = (r: ReturnType<typeof buildFec>, id: string) => r.controls.find((c) => c.id === id)!;

describe("P138 — la forme de la trace", () => {
  it("nomme le geste, le compte de lignes et chaque ligne, sans doublon", () => {
    const texte = resumerLettrage("A", [
      { entryId: "e1", lineId: "l1" },
      { entryId: "e1", lineId: "l1" },
      { entryId: "e2", lineId: "l2" },
    ]);
    expect(texte).toBe("2 ligne(s) lettrées : A · lignes: e1:l1, e2:l2");
  });

  it("n'invente pas de partie machine quand aucune ligne n'est désignée", () => {
    expect(resumerLettrage("A", [])).toBe("0 ligne(s) lettrées : A");
    expect(refsTrace(log({ after: resumerLettrage("A", []) }))).toEqual([]);
  });

  it("le délettrage est un geste qui a sa propre phrase", () => {
    expect(resumerDelettrage("B", [{ entryId: "e9", lineId: "l9" }])).toBe("1 ligne(s) délettrée(s) : B · lignes: e9:l9");
  });

  it("relit exactement ce qu'elle a écrit", () => {
    const refs = [
      { entryId: "e1", lineId: "l1" },
      { entryId: "e2", lineId: "l2" },
    ];
    expect(refsTrace(log({ after: resumerLettrage("A", refs) }))).toEqual(refs);
  });

  it("l'écran ne montre pas la partie machine : les identifiants restent dans la trace", () => {
    const after = resumerLettrage("A", [{ entryId: "3f2a-1", lineId: "9c1e-2" }]);
    expect(after).toContain("3f2a-1:9c1e-2");
    expect(texteSansRefs(after)).toBe("1 ligne(s) lettrées : A");
    // Une trace sans partie machine (ou vide) se lit telle quelle.
    expect(texteSansRefs("2 ligne(s) lettrées : A")).toBe("2 ligne(s) lettrées : A");
    expect(texteSansRefs(null)).toBe("");
  });

  it("ne devine rien : une trace P62 sans lignes, ou une partie machine abîmée", () => {
    expect(refsTrace(log({ after: "2 ligne(s) lettrées : A" }))).toEqual([]);
    // Un morceau sans couple complet est écarté, les autres passent.
    expect(refsTrace(log({ after: "x · lignes: e1, :l2, e3:, e9:l9" }))).toEqual([{ entryId: "e9", lineId: "l9" }]);
  });
});

describe("P138 — la date suit la ligne, plus le code", () => {
  it("deux lignes du même code portent chacune leur date", () => {
    const dates = datesDeLettrageParLigne([
      log({ after: resumerLettrage("A", [{ entryId: "e1", lineId: "l1" }]), createdAt: "2026-05-04T11:00:00.000Z" }),
      log({ after: resumerLettrage("A", [{ entryId: "e2", lineId: "l2" }]), createdAt: "2026-05-09T11:00:00.000Z" }),
    ]);
    expect(dates.get("e1:l1")).toBe("2026-05-04");
    expect(dates.get("e2:l2")).toBe("2026-05-09");
  });

  it("une ligne relettrée garde la date de sa dernière trace, quel que soit l'ordre", () => {
    const recente = log({ after: resumerLettrage("B", [{ entryId: "e1", lineId: "l1" }]), createdAt: "2026-06-02T08:00:00.000Z" });
    const ancienne = log({ after: resumerLettrage("A", [{ entryId: "e1", lineId: "l1" }]), createdAt: "2026-04-02T08:00:00.000Z" });
    expect(datesDeLettrageParLigne([recente, ancienne]).get("e1:l1")).toBe("2026-06-02");
    expect(datesDeLettrageParLigne([ancienne, recente]).get("e1:l1")).toBe("2026-06-02");
  });

  it("un délettrage ne date rien : il retire", () => {
    const dates = datesDeLettrageParLigne([
      log({ action: "UNLETTER", after: resumerDelettrage("A", [{ entryId: "e1", lineId: "l1" }]) }),
    ]);
    expect(dates.size).toBe(0);
  });
});

describe("P138 — dans l'export FEC", () => {
  const deuxFactures = () => [
    entry("e1", [line({ accountId: "411", debit: 118000, letter: "A", id: "l1" }), line({ accountId: "701", credit: 118000, id: "l1b" })]),
    entry("e2", [line({ accountId: "411", debit: 50000, letter: "A", id: "l2" }), line({ accountId: "701", credit: 50000, id: "l2b" })]),
  ];

  it("un code réutilisé ne perd plus la date : chaque ligne est datée par sa trace", () => {
    const r = buildFec(deuxFactures(), journals, accounts, [], null, [
      log({ after: resumerLettrage("A", [{ entryId: "e1", lineId: "l1" }]), createdAt: "2026-05-04T11:00:00.000Z" }),
      log({ after: resumerLettrage("A", [{ entryId: "e2", lineId: "l2" }]), createdAt: "2026-05-09T11:00:00.000Z" }),
    ]);
    expect([dateLet(r, 0), dateLet(r, 2)]).toEqual(["20260504", "20260509"]);
    expect(controle(r, "lettrage").level).toBe("ok");
    expect(controle(r, "lettrage").detail).toContain("2 par la trace de leur propre ligne");
  });

  it("l'historique P62 reste lu comme avant : code ambigu, date vide", () => {
    const r = buildFec(deuxFactures(), journals, accounts, [], null, [
      log({ after: "1 ligne(s) lettrées : A", createdAt: "2026-05-04T11:00:00.000Z" }),
      log({ after: "1 ligne(s) lettrées : A", createdAt: "2026-05-09T11:00:00.000Z" }),
    ]);
    expect(dateLet(r, 0)).toBe("");
    expect(controle(r, "lettrage").level).toBe("warning");
    expect(controle(r, "lettrage").detail).toContain("2 sans date");
    expect(controle(r, "lettrage").detail).toContain("0 par la trace de leur propre ligne");
  });
});

describe("P138 — le journal d'audit des actions", () => {
  // `mutate` est une file asynchrone (voir cloture.test.ts) : on la laisse passer.
  const sleep = (ms = 20) => new Promise((r) => setTimeout(r, ms));

  it("lettrer écrit une trace qui nomme la ligne, délettrer aussi", async () => {
    resetDB();
    seedDatabase();
    const db = getDB();
    const before = db.auditLogs.length;
    const e = db.entries.find((x) => x.status === "validated" && x.lines.length > 1)!;
    const l = e.lines[0];
    expect(letterLines([{ entryId: e.id, lineId: l.id }], "Z").ok).toBe(true);
    await sleep();
    const traceLettrage = getDB().auditLogs[0];
    expect(traceLettrage.action).toBe("LETTER");
    expect(refsTrace(traceLettrage)).toEqual([{ entryId: e.id, lineId: l.id }]);
    expect(traceLettrage.after).toContain("lettrées : Z");

    expect(unletterLines([{ entryId: e.id, lineId: l.id }], "mauvais code de lettrage").ok).toBe(true);
    await sleep();
    const traceDelettrage = getDB().auditLogs[0];
    expect(traceDelettrage.action).toBe("UNLETTER");
    expect(refsTrace(traceDelettrage)).toEqual([{ entryId: e.id, lineId: l.id }]);
    expect(traceDelettrage.after).toContain("délettrée(s)");
    expect(getDB().auditLogs.length).toBe(before + 2);
  });

  it("un délettrage sans code à retirer n'écrit pas de trace vide", async () => {
    resetDB();
    seedDatabase();
    const db = getDB();
    const e = db.entries.find((x) => x.status === "validated" && x.lines.every((l) => !l.letter))!;
    const avant = db.auditLogs.length;
    unletterLines([{ entryId: e.id, lineId: e.lines[0].id }], "ligne jamais lettrée");
    await sleep();
    expect(getDB().auditLogs.length).toBe(avant);
  });
});
