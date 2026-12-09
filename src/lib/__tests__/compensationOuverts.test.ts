import { texteur } from "../i18n";
/**
 * P133 — Un encours réglé ne vieillit plus.
 *
 * Défaut mesuré : la balance âgée ne regardait que `line.letter`. Une facture
 * payée mais non lettrée restait ouverte de son montant entier et vieillissait,
 * alors que le compte du tiers était soldé — le total de la balance âgée ne
 * tombait pas sur le solde réel des comptes 411/401.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { compenserOuverts } from "../compensationOuverts";
import { agedBalance } from "../ledger";
import type { JournalEntry, ThirdParty } from "../types";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

const facture = (due: string, montant: number) => ({ date: due, due, montant });

describe("P133 > le règlement éteint la facture, du plus ancien au plus récent", () => {
  it("une facture payée intégralement ne laisse rien ouvert", () => {
    expect(compenserOuverts([facture("2026-01-31", 1_000_000), facture("2026-02-10", -1_000_000)])).toEqual([]);
  });

  it("un règlement partiel laisse la facture ouverte de son reste, à son échéance", () => {
    const restes = compenserOuverts([facture("2026-01-31", 1_000_000), facture("2026-02-10", -400_000)]);
    expect(restes).toHaveLength(1);
    expect(restes[0].montant).toBe(600_000);
    expect(restes[0].due).toBe("2026-01-31");
  });

  it("un paiement éteint d'abord la facture la plus ancienne", () => {
    const restes = compenserOuverts([
      facture("2026-03-31", 700_000),
      facture("2026-01-31", 500_000),
      facture("2026-02-10", -500_000),
    ]);
    expect(restes.map((r) => [r.due, r.montant])).toEqual([["2026-03-31", 700_000]]);
  });

  it("un paiement plus gros que la première facture attaque la suivante", () => {
    const restes = compenserOuverts([
      facture("2026-01-31", 300_000),
      facture("2026-02-28", 500_000),
      facture("2026-03-05", -600_000),
    ]);
    expect(restes.map((r) => [r.due, r.montant])).toEqual([["2026-02-28", 200_000]]);
  });

  it("un trop-perçu reste ouvert en négatif : c'est une avance, pas un zéro", () => {
    const restes = compenserOuverts([facture("2026-01-31", 300_000), facture("2026-02-05", -500_000)]);
    expect(restes).toHaveLength(1);
    expect(restes[0].montant).toBe(-200_000);
  });

  it("deux règlements éteignent deux factures, quel que soit l'ordre reçu", () => {
    const dansLeDesordre = compenserOuverts([
      facture("2026-02-10", -400_000),
      facture("2026-02-28", 400_000),
      facture("2026-01-15", -600_000),
      facture("2026-01-31", 600_000),
    ]);
    expect(dansLeDesordre).toEqual([]);
  });

  it("sans règlement, tout reste ouvert dans l'ordre des échéances", () => {
    const restes = compenserOuverts([facture("2026-03-31", 100), facture("2026-01-31", 200)]);
    expect(restes.map((r) => r.montant)).toEqual([200, 100]);
  });

  it("ne modifie pas la liste reçue", () => {
    const ouverts = [facture("2026-01-31", 1_000_000), facture("2026-02-10", -400_000)];
    const copie = ouverts.map((o) => ({ ...o }));
    compenserOuverts(ouverts);
    expect(ouverts).toEqual(copie);
  });
});

describe("P133 > la balance âgée ne fait plus vieillir un encours soldé", () => {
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

  const ecriture = (id: string, date: string, debit: number, credit: number, letter?: string): JournalEntry => ({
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

  it("une facture de janvier payée en février sort de la balance âgée", () => {
    const rows = agedBalance([ecriture("F1", "2026-01-10", 1_000_000, 0), ecriture("R1", "2026-02-10", 0, 1_000_000)], [tiers], now);
    expect(rows).toEqual([]);
  });

  it("un règlement partiel laisse vieillir le seul reste, dans la bonne tranche", () => {
    const rows = agedBalance(
      [ecriture("F1", "2026-01-10", 1_000_000, 0), ecriture("R1", "2026-02-10", 0, 400_000)],
      [tiers],
      now,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].total).toBe(600_000);
    // échéance 10/01, consultée le 20/04 : 100 jours de retard → +90 j
    expect(rows[0].tranches[4]).toBe(600_000);
  });

  it("une avance reste visible en négatif, en « non échu »", () => {
    // Un règlement d'avance porte une échéance future : il n'est pas « échu ».
    const rows = agedBalance([ecriture("R1", "2026-05-18", 0, 250_000)], [tiers], now);
    expect(rows).toHaveLength(1);
    expect(rows[0].total).toBe(-250_000);
    expect(rows[0].tranches[0]).toBe(-250_000);
  });
});

describe("P133 > la balance âgée passe par la compensation (garde de source)", () => {
  const ledger = lire("src/lib/ledger.ts");

  it("l'écran dit que l'encours est net des règlements", () => {
    expect(lire("src/pages/Financials.tsx")).toContain('subtitle={tr("agee.sousTitre")}');
    expect(texteur("fr")("agee.sousTitre")).toContain("Encours nets des règlements non lettrés (compensation FIFO par échéance)");
    expect(texteur("en")("agee.sousTitre")).toContain("net of unmatched payments (FIFO offset by due date)");
  });

  it("les restes viennent de la fonction pure, pas d'une somme de lignes", () => {
    // P149 — la compensation a déménagé d'un cran : le grand livre ne calcule
    // plus d'encours, il range en tranches ce que `encoursOuverts` a compensé.
    expect(ledger).toContain("encoursParTiers(entries, tiers, now)");
    const moteur = lire("src/lib/encoursOuverts.ts");
    expect(moteur).toContain("const restes = compenserOuverts(pieces.map((p) => p.ouvert));");
  });
});
