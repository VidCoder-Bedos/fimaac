/**
 * P134 — L'échéancier lit le même encours que la balance âgée.
 *
 * Défaut mesuré : après P132/P133, la balance âgée ne fait plus vieillir un
 * encours réglé — mais `echeancier` listait encore **chaque ligne non lettrée**
 * séparément, sans compensation. Une facture payée restait donc « à recevoir »
 * sur l'onglet Échéancier, avec un montant plein, et la même facture partiellement
 * réglée y figurait pour son montant d'origine.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { echeancier } from "../ledger";
import type { JournalEntry, ThirdParty } from "../types";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

const tiers: ThirdParty = {
  id: "t1",
  organizationId: "org-1",
  companyId: "c1",
  code: "CLI-1",
  collective: "411",
  type: "customer",
  name: "Client 1",
  city: "Lomé",
  nif: "",
  contact: "",
  phone: "",
  country: "TG",
  paymentTerms: "comptant",
  creditLimit: 0,
  createdAt: "2026-01-01",
};

const piece = (id: string, date: string, debit: number, credit: number, letter?: string): JournalEntry => ({
  id,
  companyId: "c1",
  fiscalYearId: "fy1",
  periodId: "p1",
  journalId: "j1",
  number: id,
  date,
  reference: "",
  label: `Pièce ${id}`,
  sourceDocumentId: null,
  authorId: "u1",
  validatorId: null,
  status: "validated",
  lines: [
    {
      id: `l-${id}`,
      accountId: "411",
      label: `Pièce ${id}`,
      debit,
      credit,
      taxCode: null,
      thirdPartyId: "t1",
      analytic: null,
      letter: letter ?? null,
    },
  ],
  attachmentDocIds: [],
  createdAt: date,
  updatedAt: date,
});

const now = new Date("2026-04-20T00:00:00Z");

describe("P134 > l'échéancier ne propose plus ce qui est déjà réglé", () => {
  it("une facture entièrement réglée disparaît", () => {
    expect(echeancier([piece("F1", "2026-01-10", 1_000_000, 0), piece("R1", "2026-02-10", 0, 1_000_000)], [tiers], now)).toEqual([]);
  });

  it("une facture partiellement réglée n'y figure que pour son reste", () => {
    const rows = echeancier([piece("F1", "2026-01-10", 1_000_000, 0), piece("R1", "2026-02-10", 0, 400_000)], [tiers], now);
    expect(rows).toHaveLength(1);
    expect(rows[0].amount).toBe(600_000);
    expect(rows[0].number).toBe("F1");
    expect(rows[0].due).toBe("2026-01-10");
  });

  it("le règlement éteint la facture la plus ancienne", () => {
    const rows = echeancier(
      [
        piece("F2", "2026-03-31", 700_000, 0),
        piece("F1", "2026-01-31", 500_000, 0),
        piece("R1", "2026-02-10", 0, 500_000),
      ],
      [tiers],
      now,
    );
    expect(rows.map((r) => [r.number, r.amount])).toEqual([["F2", 700_000]]);
  });

  it("les jours sont des jours restants : négatif = en retard", () => {
    const rows = echeancier([piece("F1", "2026-01-10", 1_000_000, 0)], [tiers], now);
    expect(rows[0].days).toBe(-100);
    expect(rows[0].overdue).toBe(true);
  });

  it("une échéance future reste positive et non en retard", () => {
    const rows = echeancier([piece("F1", "2026-05-10", 1_000_000, 0)], [tiers], now);
    expect(rows[0].days).toBe(20);
    expect(rows[0].overdue).toBe(false);
  });

  it("une ligne lettrée n'est jamais proposée, même non compensée", () => {
    expect(echeancier([piece("F1", "2026-01-10", 1_000_000, 0, "L1")], [tiers], now)).toEqual([]);
  });

  it("une avance reste visible, en négatif", () => {
    const rows = echeancier([piece("A1", "2026-01-05", 0, 300_000)], [tiers], now);
    expect(rows).toHaveLength(1);
    expect(rows[0].amount).toBe(-300_000);
  });

  it("l'échéancier est trié par échéance", () => {
    const rows = echeancier([piece("F2", "2026-03-31", 100, 0), piece("F1", "2026-01-31", 200, 0)], [tiers], now);
    expect(rows.map((r) => r.number)).toEqual(["F1", "F2"]);
  });

  it("une ligne étrangère au tiers ne s'y invite pas", () => {
    const autre = { ...piece("X1", "2026-01-10", 900, 0) };
    autre.lines = [{ ...autre.lines[0], thirdPartyId: "t2" }];
    expect(echeancier([autre], [tiers], now)).toEqual([]);
  });
});

describe("P134 > l'échéancier passe par la compensation (garde de source)", () => {
  const ledger = lire("src/lib/ledger.ts");

  it("les restes viennent de la fonction pure de P133", () => {
    // P149 — l'échéancier ne compense plus lui-même : il lit les pièces ouvertes
    // du moteur commun, qui porte numéro et libellé.
    expect(ledger).toContain("for (const { tier, pieces } of encoursParTiers(entries, tiers, now))");
    expect(ledger).toContain("amount: p.montant");
    expect(lire("src/lib/encoursOuverts.ts")).toContain("const restes = compenserOuverts(pieces.map((p) => p.ouvert));");
  });

  it("plus aucune somme de lignes non compensées", () => {
    expect(ledger).not.toContain("daysUntil(");
  });

  it("l'écran ne compte plus une facture réglée dans l'onglet Échéancier", () => {
    expect(lire("src/pages/Financials.tsx")).toContain("const eche = echeancier(entries, tiers);");
  });
});
