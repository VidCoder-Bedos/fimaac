/**
 * P64 — Une clôture qui ne clôt rien.
 *
 * La saisie respectait déjà la clôture (P9), mais valider, contrepasser et
 * lettrer une écriture d'une période close ne vérifiait rien — et on pouvait
 * clôturer un mois sur des brouillons. Ici : une date figée ne se modifie plus
 * par un autre chemin que la réouverture, et rien n'échoue en silence.
 */
import { describe, expect, it } from "vitest";
import { seedDatabase } from "../seed";
import { getDB, resetDB } from "../store";
import {
  addEntry,
  autoLetter,
  closePeriod,
  counterEntry,
  letterLines,
  reopenPeriod,
  setEntryStatus,
  unletterLines,
} from "../actions";
import { verrouEcriture } from "../periods";

const sleep = (ms = 150) => new Promise((r) => setTimeout(r, ms));

/** Prépare la démo et rend la société, une écriture validée de janvier et janvier. */
function dossier() {
  resetDB();
  seedDatabase();
  const db = getDB();
  const company = db.companies[0];
  const january = db.periods.find((p) => p.companyId === company.id && p.month === 1 && p.year === 2026)!;
  const entry = db.entries.find((e) => e.companyId === company.id && e.periodId === january.id)!;
  return { company, january, entry };
}

describe("P64 — verrou de clôture", () => {
  it("ne bloque que sur une clôture, jamais sur une date simplement inhabituelle", () => {
    const db = getDB();
    seedDatabase();
    const periods = db.periods;
    expect(verrouEcriture("2026-01-15", db.fiscalYears, periods, "co-demo").bloque).toBe(false);
    expect(verrouEcriture("2026-01-15", db.fiscalYears, [{ ...periods[0], status: "closed" }], "co-demo").bloque).toBe(true);
    // Hors exercice : ce n'est pas un verrou de clôture (la saisie le refusera).
    expect(verrouEcriture("2099-01-15", db.fiscalYears, periods, "co-demo").bloque).toBe(false);
  });

  it("refuse de clôturer une période qui contient un brouillon, et nomme la pièce", async () => {
    const { company, january } = dossier();
    const journalId = getDB().journals.find((j) => j.companyId === company.id)!.id;
    const draft = addEntry(company.id, {
      date: "2026-01-28",
      journalId,
      reference: "TEST-CLOTURE",
      label: "Brouillon de test",
      status: "draft",
      lines: [
        { accountId: "6021", label: "Achat", debit: 10_000, credit: 0 },
        { accountId: "4011", label: "Fournisseur", debit: 0, credit: 10_000 },
      ],
    });
    await sleep();
    const attendu = getDB().entries.find((e) => e.id === draft)!;

    const r = closePeriod(january.id);
    expect(r.ok).toBe(false);
    expect(r.error).toContain("1 écriture(s) non validée(s)");
    expect(r.error).toContain(attendu.number);
    await sleep();
    expect(getDB().periods.find((p) => p.id === january.id)!.status).toBe("open");
  });

  it("clôture une période propre, en le traçant", async () => {
    const { january } = dossier();
    const r = closePeriod(january.id);
    expect(r.ok).toBe(true);
    await sleep();
    expect(getDB().periods.find((p) => p.id === january.id)!.status).toBe("closed");
    expect(getDB().auditLogs[0].action).toBe("CLOSE_PERIOD");
    expect(getDB().auditLogs[0].after).toContain("clôturée");
    // Re-clôturer ne fait rien et le dit.
    expect(closePeriod(january.id)).toEqual({ ok: false, error: "La période janvier 2026 est déjà clôturée." });
  });

  it("refuse de changer le statut d'une écriture d'une période close", async () => {
    const { entry, january } = dossier();
    expect(closePeriod(january.id).ok).toBe(true);
    await sleep();

    const r = setEntryStatus(entry.id, "rejected");
    expect(r.ok).toBe(false);
    expect(r.error).toContain("janvier 2026");
    expect(r.error).toContain(entry.number);
    expect(r.error).toContain("réouvrez la période");
    await sleep();
    expect(getDB().entries.find((e) => e.id === entry.id)!.status).toBe("validated");
  });

  it("refuse de contrepasser dans une période close (aucune écriture créée)", async () => {
    const { entry, january } = dossier();
    expect(closePeriod(january.id).ok).toBe(true);
    await sleep();
    const avant = getDB().entries.length;

    const r = counterEntry(entry.id);
    expect(r.ok).toBe(false);
    expect(r.error).toContain("Contrepassation refusée");
    expect(r.error).toContain("2026-01-");
    await sleep();
    expect(getDB().entries.length).toBe(avant);
  });

  it("refuse le lettrage et le délettrage dans une période close", async () => {
    const { entry, january } = dossier();
    const line = entry.lines[0];
    expect(closePeriod(january.id).ok).toBe(true);
    await sleep();

    const r = letterLines([{ entryId: entry.id, lineId: line.id }], "A");
    expect(r.ok).toBe(false);
    expect(r.error).toContain("Lettrage refusé");
    expect(r.error).toContain(entry.number);
    await sleep();
    expect(getDB().entries.find((e) => e.id === entry.id)!.lines[0].letter ?? null).toBeNull();

    const u = unletterLines([{ entryId: entry.id, lineId: line.id }], "période clôturée : contrôle du verrou");
    expect(u.ok).toBe(false);
    expect(u.error).toContain("Délettrage refusé");
  });

  it("le lettrage automatique ignore les lignes closes et dit combien", async () => {
    const { company, entry, january } = dossier();
    expect(closePeriod(january.id).ok).toBe(true);
    await sleep();
    // Une facture client payée le même mois : le compte 4111 a un débit et un crédit.
    const r = autoLetter(company.id, entry.lines[0].accountId);
    const r2 = autoLetter(company.id, "4111");
    expect(r.ignores + r2.ignores).toBeGreaterThan(0);
    expect(r.lettered + r2.lettered).toBe(0);
    await sleep();
    expect(getDB().entries.find((e) => e.id === entry.id)!.lines[0].letter ?? null).toBeNull();
  });

  it("après réouverture, les mêmes gestes réussissent", async () => {
    const { entry, january } = dossier();
    expect(closePeriod(january.id).ok).toBe(true);
    await sleep();
    expect(setEntryStatus(entry.id, "rejected").ok).toBe(false);

    reopenPeriod(january.id);
    await sleep();

    expect(setEntryStatus(entry.id, "rejected").ok).toBe(true);
    await sleep();
    expect(getDB().entries.find((e) => e.id === entry.id)!.status).toBe("rejected");

    expect(counterEntry(entry.id).ok).toBe(true);
    await sleep();
    expect(getDB().entries.some((e) => e.number === `${entry.number}-C`)).toBe(true);
  });

  it("une période ouverte n'est jamais bridée : valider, contrepasser, lettrer", async () => {
    const { company } = dossier();
    const journalId = getDB().journals.find((j) => j.companyId === company.id)!.id;
    const draft = addEntry(company.id, {
      date: "2026-03-10",
      journalId,
      reference: "TEST-OUVERT",
      label: "Brouillon mars",
      status: "draft",
      lines: [
        { accountId: "6021", label: "Achat", debit: 5_000, credit: 0 },
        { accountId: "4011", label: "Fournisseur", debit: 0, credit: 5_000 },
      ],
    });
    await sleep();
    expect(setEntryStatus(draft, "validated").ok).toBe(true);
    await sleep();
    const e = getDB().entries.find((x) => x.id === draft)!;
    expect(e.status).toBe("validated");
    expect(counterEntry(draft).ok).toBe(true);
    await sleep();
    expect(letterLines([{ entryId: draft, lineId: e.lines[0].id }], "B").ok).toBe(true);
  });
});
