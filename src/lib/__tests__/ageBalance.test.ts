/**
 * P132 — La balance âgée vieillit par échéance, pas par date de pièce.
 *
 * Défaut mesuré : l'âge d'un encours se comptait avec la date de l'écriture. Une
 * facture du 1er mars à 45 jours, consultée le 20 avril, tombait dans « 31-60 j »
 * alors qu'elle n'était pas échue ; une facture de 25 jours à 30 jours
 * d'échéance était en retard sans que rien ne le montre.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { echeanceDuTiers, joursDeRetard, libellesTranches, trancheAge } from "../ageBalance";
import { joursEcheance } from "../conditionsPaiement";
import { agedBalance } from "../ledger";
import type { JournalEntry, ThirdParty } from "../types";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

const tiers = (id: string, terms: string): ThirdParty => ({
  id,
  organizationId: "org-1",
  companyId: "c1",
  code: `CLI-${id}`,
  collective: "411",
  type: "customer",
  name: `Client ${id}`,
  city: "Lomé",
  nif: "",
  contact: "",
  phone: "",
  country: "TG",
  paymentTerms: terms,
  creditLimit: 0,
  createdAt: "2026-01-01",
});

const facture = (id: string, date: string, montant: number, tierId: string): JournalEntry => ({
  id,
  companyId: "c1",
  fiscalYearId: "fy1",
  periodId: "p1",
  journalId: "j1",
  number: id,
  date,
  reference: "",
  label: `Facture ${id}`,
  sourceDocumentId: null,
  authorId: "u1",
  validatorId: null,
  status: "validated",
  lines: [
    {
      id: `l-${id}`,
      accountId: "411",
      label: `Facture ${id}`,
      debit: montant,
      credit: 0,
      taxCode: null,
      thirdPartyId: tierId,
      analytic: null,
    },
  ],
  attachmentDocIds: [],
  createdAt: date,
  updatedAt: date,
});

describe("P132 > les conditions de règlement se lisent une seule fois", () => {
  it("un nombre dans la condition donne ce nombre de jours", () => {
    expect(joursEcheance("30 jours")).toBe(30);
    expect(joursEcheance("45 jours fin de mois")).toBe(45);
  });

  it("comptant vaut 0, mensuel vaut 30, l'absence vaut 30", () => {
    expect(joursEcheance("comptant")).toBe(0);
    expect(joursEcheance("mensuel")).toBe(30);
    expect(joursEcheance("")).toBe(30);
    expect(joursEcheance(undefined)).toBe(30);
  });

});

describe("P132 > l'âge se compte à partir de l'échéance", () => {
  it("l'échéance est la date de pièce plus les conditions", () => {
    expect(echeanceDuTiers("2026-03-01", "45 jours")).toBe("2026-04-15");
    expect(echeanceDuTiers("2026-03-01", "60 jours")).toBe("2026-04-30");
    expect(echeanceDuTiers("2026-03-01", "comptant")).toBe("2026-03-01");
  });

  it("le retard est négatif avant l'échéance, positif après", () => {
    const jour = new Date("2026-04-20T00:00:00Z");
    expect(joursDeRetard("2026-04-15", jour)).toBe(5);
    expect(joursDeRetard("2026-05-01", jour)).toBe(-11);
  });

  it("les bornes de tranche sont incluses en haut", () => {
    expect(trancheAge(-1)).toBe(0); // non échu
    expect(trancheAge(0)).toBe(1);
    expect(trancheAge(30)).toBe(1);
    expect(trancheAge(31)).toBe(2);
    expect(trancheAge(60)).toBe(2);
    expect(trancheAge(61)).toBe(3);
    expect(trancheAge(90)).toBe(3);
    expect(trancheAge(91)).toBe(4);
  });

  it("cinq tranches, la première s'appelle « Non échu »", () => {
    expect(libellesTranches()).toHaveLength(5);
    expect(libellesTranches()[0]).toBe("Non échu");
    expect(libellesTranches()[4]).toBe("+90 j");
  });
});

describe("P132 > la balance âgée d'un client selon ses conditions", () => {
  const now = new Date("2026-04-20T00:00:00Z");

  it("une facture pas encore échue va dans « Non échu », pas dans 0-30 j", () => {
    // 01/03 + 60 jours = 30/04 : pas échue au 20/04, donc non échue — et non
    // « 50 jours de date de pièce », ce que comptait l'ancienne formule.
    const rows = agedBalance([facture("F1", "2026-03-01", 1_000_000, "t1")], [tiers("t1", "60 jours")], now);
    expect(rows).toHaveLength(1);
    expect(rows[0].tranches[0]).toBe(1_000_000);
    expect(rows[0].tranches.slice(1)).toEqual([0, 0, 0, 0]);
    expect(rows[0].open[0].due).toBe("2026-04-30");
    expect(rows[0].open[0].days).toBe(-10);
  });

  it("à 45 jours, la même facture est échue de 5 jours → 0-30 j", () => {
    const rows = agedBalance([facture("F1", "2026-03-01", 1_000_000, "t1")], [tiers("t1", "45 jours")], now);
    expect(rows[0].tranches[1]).toBe(1_000_000);
    expect(rows[0].open[0].due).toBe("2026-04-15");
    expect(rows[0].open[0].days).toBe(5);
  });

  it("à 30 jours, la même facture a 20 jours de retard → 0-30 j", () => {
    const tard = agedBalance([facture("F1", "2026-03-01", 1_000_000, "t1")], [tiers("t1", "30 jours")], now);
    expect(tard[0].tranches[1]).toBe(1_000_000);
    expect(tard[0].open[0].due).toBe("2026-03-31");
  });

  it("le total ne dépend pas de la tranche", () => {
    const rows = agedBalance([facture("F1", "2026-03-01", 1_000_000, "t1")], [tiers("t1", "60 jours")], now);
    expect(rows[0].total).toBe(1_000_000);
  });
});

describe("P132 > l'écran et l'export suivent les cinq tranches (garde de source)", () => {
  const ledger = lire("src/lib/ledger.ts");
  const page = lire("src/pages/Financials.tsx");

  it("l'export écrit les cinq tranches depuis la même liste", () => {
    // P143 — l'en-tête suit la grille **utilisée** (libellesTranches(seuils)),
    // plus une liste figée.
    expect(ledger).toContain('const header = ["Tiers", "Type", ...libellesTranches(seuils), "Total"];');
    expect(ledger).toContain("[...r.tranches, r.total]");
  });

  it("la balance âgée passe par l'échéance du tiers", () => {
    // P149 — l'échéance se calcule dans le moteur commun d'encours.
    expect(lire("src/lib/encoursOuverts.ts")).toContain("due: echeanceDuTiers(e.date, tier.paymentTerms)");
    expect(ledger).not.toContain("new Date(e.date).getTime()) / 86400000");
  });

  it("le tableau affiche « Non échu » en première colonne", () => {
    // P143 — les colonnes viennent de la grille choisie, dont la première est
    // toujours « Non échu ».
    // P148 — les en-têtes portent leur portée ; la garde suit la nouvelle balise.
    expect(page).toContain("{libellesTranchesAffiches.map((l) => <th scope=\"col\" key={l} className=\"px-3 py-2 text-right\">{l}</th>)}");
    expect(libellesTranches()[0]).toBe("Non échu");
  });
});
