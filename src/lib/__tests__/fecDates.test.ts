/**
 * P62 — Un FEC ne date que ce qui est daté.
 *
 * ValidDate était remplie avec `updatedAt` (dernière modification) et DateLet
 * restait toujours vide. Les deux colonnes sont désormais relues : le champ
 * `validatedAt` d'abord, la trace d'audit ensuite, **rien** enfin — une colonne
 * vide est une information, une date inventée est une faute.
 */
import { describe, expect, it } from "vitest";
import { buildFec } from "../fec";
import { resolveLetteringDates, resolveValidationDates, jourDe } from "../fecDates";
import type { Account, AuditLog, JournalEntry } from "../types";
import { seedDatabase } from "../seed";
import { getDB, resetDB } from "../store";
import { setEntryStatus } from "../actions";

const accounts = [
  { code: "411", label: "Clients", postable: true } as unknown as Account,
  { code: "701", label: "Ventes", postable: true } as unknown as Account,
];
const journals = [{ id: "j1", code: "VE", type: "sales" }];

const line = (o: Partial<JournalEntry["lines"][number]>) =>
  ({ accountId: "411", debit: 0, credit: 0, label: "", taxCode: null, thirdPartyId: null, analytic: null, ...o }) as JournalEntry["lines"][number];

const entry = (o: Partial<JournalEntry> = {}): JournalEntry =>
  ({
    id: "e1",
    number: "VE-001",
    journalId: "j1",
    companyId: "c1",
    date: "2026-03-05",
    label: "Facture",
    reference: "F-2026-001",
    status: "validated",
    updatedAt: "2026-09-30T10:00:00.000Z",
    lines: [line({ accountId: "411", debit: 118000 }), line({ accountId: "701", credit: 118000 })],
    ...o,
  }) as unknown as JournalEntry;

let seq = 0;
const log = (o: Partial<AuditLog>): AuditLog =>
  ({
    id: `l${++seq}`,
    userId: "u1",
    organizationId: "o1",
    action: "ENTRY_STATUS",
    entity: "JournalEntry",
    entityId: "e1",
    before: null,
    after: "VE-001 → validated",
    ip: "127.0.0.1",
    createdAt: "2026-03-06T09:00:00.000Z",
    ...o,
  }) as AuditLog;

const validDate = (r: ReturnType<typeof buildFec>) => r.rows[0][15];
const dateLet = (r: ReturnType<typeof buildFec>) => r.rows[0][14];
const controle = (r: ReturnType<typeof buildFec>, id: string) => r.controls.find((c) => c.id === id)!;

describe("P62 — dates de validation", () => {
  it("préfère la date de validation au champ updatedAt", () => {
    const r = buildFec([entry({ validatedAt: "2026-03-06T08:00:00.000Z" })], journals, accounts);
    expect(validDate(r)).toBe("20260306");
    expect(validDate(r)).not.toBe("20260930");
    expect(controle(r, "validDate").level).toBe("ok");
  });

  it("relit la trace d'audit pour l'historique, sans se fier à updatedAt", () => {
    const r = buildFec([entry()], journals, accounts, [], null, [log({})]);
    expect(validDate(r)).toBe("20260306");
    expect(controle(r, "validDate").level).toBe("ok");
  });

  it("retient la validation la plus récente quand l'écriture a été re-validée", () => {
    const r = buildFec([entry()], journals, accounts, [], null, [
      log({ createdAt: "2026-02-01T09:00:00.000Z" }),
      log({ createdAt: "2026-04-20T09:00:00.000Z" }),
    ]);
    expect(validDate(r)).toBe("20260420");
  });

  it("laisse la colonne VIDE quand aucune trace n'existe, et le dit", () => {
    const r = buildFec([entry({ updatedAt: "2026-09-30T10:00:00.000Z" })], journals, accounts);
    expect(validDate(r)).toBe("");
    expect(controle(r, "validDate").level).toBe("warning");
    expect(controle(r, "validDate").detail).toContain("1 sans trace");
    expect(controle(r, "validDate").detail).toContain("plutôt que d'exporter la date de dernière modification");
  });

  it("une trace qui ne dit pas « validée » ne date rien", () => {
    const r = buildFec([entry()], journals, accounts, [], null, [log({ after: "VE-001 → draft" })]);
    expect(validDate(r)).toBe("");
    // Une modification d'écriture n'est pas une validation.
    expect(resolveValidationDates([entry()], [log({ action: "UPDATE_ENTRY", after: "modifiée" })]).sansTrace).toEqual(["e1"]);
  });
});

describe("P62 — dates de lettrage", () => {
  const lettree = () =>
    entry({
      lines: [
        line({ accountId: "411", debit: 118000, letter: "A" }),
        line({ accountId: "701", credit: 118000 }),
      ],
    });
  const logLettre = (code: string, createdAt = "2026-05-04T11:00:00.000Z") =>
    log({ action: "LETTER", entity: "JournalEntryLine", entityId: code, after: `2 ligne(s) lettrées : ${code}`, createdAt });

  it("date une ligne dont le code de lettrage n'a qu'une trace", () => {
    const r = buildFec([lettree()], journals, accounts, [], null, [logLettre("A")]);
    expect(dateLet(r)).toBe("20260504");
    expect(controle(r, "lettrage").level).toBe("ok");
  });

  it("ne date pas un code réutilisé : le code part, la date reste vide", () => {
    const r = buildFec([lettree()], journals, accounts, [], null, [
      logLettre("A", "2026-05-04T11:00:00.000Z"),
      logLettre("A", "2026-05-04T11:00:00.000Z"),
    ]);
    expect(dateLet(r)).toBe("");
    expect(controle(r, "lettrage").level).toBe("warning");
    expect(controle(r, "lettrage").detail).toContain("1 sans date");
    expect(resolveLetteringDates([logLettre("A"), logLettre("A")]).codesAmbigus).toEqual(["A"]);
  });

  it("aucune ligne lettrée : aucun avertissement inutile", () => {
    const r = buildFec([entry()], journals, accounts, [], null, []);
    expect(dateLet(r)).toBe("");
    expect(controle(r, "lettrage").level).toBe("ok");
    expect(controle(r, "lettrage").detail).toContain("Aucune ligne lettrée");
  });
});

describe("P62 — petit outillage", () => {
  it("jourDe ramène un horodatage au jour, et refuse le reste", () => {
    expect(jourDe("2026-03-06T09:00:00.000Z")).toBe("2026-03-06");
    expect(jourDe("06/03/2026")).toBe("");
    expect(jourDe(null)).toBe("");
  });

  it("un brouillon n'a pas de date de validation à chercher", () => {
    const res = resolveValidationDates([entry({ status: "draft" })], []);
    expect(res.dates.size).toBe(0);
    expect(res.sansTrace).toEqual([]);
  });
});

describe("P62 — le geste de validation écrit sa date", () => {
  const sleep = (ms = 120) => new Promise((r) => setTimeout(r, ms));

  it("valider pose validatedAt, rejeter l'efface, l'audit garde les deux traces", async () => {
    resetDB();
    seedDatabase();
    const id = getDB().entries.find((e) => e.status === "validated")!.id;
    expect(getDB().entries.find((e) => e.id === id)!.validatedAt).toBeTruthy();

    setEntryStatus(id, "rejected");
    await sleep();
    expect(getDB().entries.find((e) => e.id === id)!.validatedAt).toBeNull();

    setEntryStatus(id, "validated");
    await sleep();
    const e = getDB().entries.find((x) => x.id === id)!;
    expect(e.status).toBe("validated");
    expect(jourDe(e.validatedAt)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    // La trace d'audit du rejet ne date plus rien : seule la validation compte.
    const traces = getDB().auditLogs.filter((l) => l.entity === "JournalEntry" && l.entityId === id);
    expect(traces.some((l) => String(l.after ?? "").includes("→ rejected"))).toBe(true);
    expect(resolveValidationDates([e], traces).dates.get(id)).toBe(jourDe(e.validatedAt));
  });
});
