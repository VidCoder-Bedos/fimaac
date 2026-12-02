/**
 * P135 — La balance âgée tombe juste, ou elle dit pourquoi.
 *
 * Depuis P133, la balance âgée ne compte plus les encours réglés : son total doit
 * donc tomber exactement sur le solde des comptes collectifs (411/401). Quand il
 * ne tombe pas juste, la cause connue est une ligne collective **sans tiers** —
 * présente au grand livre, absente de tout encours. L'écran affichait le total
 * sans jamais dire s'il était réconcilié.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { lignesCollectivesSansTiers, rapprocherBalanceAgee } from "../rapprochementAgee";
import { agedBalance } from "../ledger";
import type { JournalEntry, ThirdParty } from "../types";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

describe("P135 > quels comptes sont collectifs", () => {
  // `estCompteCollectif` est interne : la règle se vérifie par le comptage.
  const ligne = (accountId: string, tierId: string | null): JournalEntry => ({
    id: `e-${accountId}-${tierId}`, companyId: "c1", fiscalYearId: "fy1", periodId: "p1", journalId: "j1",
    number: "1", date: "2026-01-10", reference: "", label: "x", sourceDocumentId: null,
    authorId: "u1", validatorId: null, status: "validated",
    lines: [{ id: "l1", accountId, label: "x", debit: 100, credit: 0, taxCode: null, thirdPartyId: tierId, analytic: null }],
    attachmentDocIds: [], createdAt: "2026-01-10", updatedAt: "2026-01-10",
  });

  it("401 et 411 sont collectifs, 512 et 601 ne le sont pas", () => {
    expect(lignesCollectivesSansTiers([ligne("4011", null), ligne("411", null)])).toBe(2);
    expect(lignesCollectivesSansTiers([ligne("512", null), ligne("601", null)])).toBe(0);
  });

  it("les préfixes se donnent, pour ne pas figer la règle", () => {
    expect(lignesCollectivesSansTiers([ligne("462", null)], ["46"])).toBe(1);
    expect(lignesCollectivesSansTiers([ligne("462", null)])).toBe(0);
  });
});

const tiers: ThirdParty = {
  id: "t1", organizationId: "org-1", companyId: "c1", code: "CLI-1", collective: "411",
  type: "customer", name: "Client 1", city: "Lomé", nif: "", contact: "", phone: "",
  country: "TG", paymentTerms: "comptant", creditLimit: 0, createdAt: "2026-01-01",
};

const piece = (id: string, date: string, debit: number, credit: number, tierId: string | null): JournalEntry => ({
  id, companyId: "c1", fiscalYearId: "fy1", periodId: "p1", journalId: "j1",
  number: id, date, reference: "", label: `Pièce ${id}`, sourceDocumentId: null,
  authorId: "u1", validatorId: null, status: "validated",
  lines: [{
    id: `l-${id}`, accountId: "411", label: `Pièce ${id}`, debit, credit,
    taxCode: null, thirdPartyId: tierId, analytic: null,
  }],
  attachmentDocIds: [], createdAt: date, updatedAt: date,
});

describe("P135 > les lignes collectives orphelines sont comptées", () => {
  it("compte les lignes sans tiers, et seulement sur les comptes collectifs", () => {
    const entries = [
      piece("A", "2026-01-10", 1_000, 0, "t1"),
      piece("B", "2026-01-11", 500, 0, null),
      piece("C", "2026-01-12", 300, 0, null),
    ];
    expect(lignesCollectivesSansTiers(entries)).toBe(2);
  });

  it("ignore les lignes à montant nul et les brouillons", () => {
    const nul = piece("D", "2026-01-13", 0, 0, null);
    const brouillon = { ...piece("E", "2026-01-14", 900, 0, null), status: "draft" as JournalEntry["status"] };
    expect(lignesCollectivesSansTiers([nul, brouillon])).toBe(0);
  });
});

describe("P135 > le verdict de réconciliation", () => {
  it("quand tout tombe juste, le dit sans réserve", () => {
    const v = rapprocherBalanceAgee(1_500_000, 1_500_000, 0);
    expect(v.ecart).toBe(0);
    expect(v.ok).toBe(true);
    expect(v.titre).toBe("Balance âgée réconciliée");
  });

  it("un écart avec des lignes orphelines nomme la cause et l'écran qui la traite", () => {
    const v = rapprocherBalanceAgee(1_200_000, 1_500_000, 3);
    expect(v.ok).toBe(false);
    expect(v.ecart).toBe(300_000);
    expect(v.description).toContain("3 ligne(s)");
    expect(v.description).toContain("Tiers manquants");
  });

  it("un écart sans ligne orpheline ne s'invente pas une cause", () => {
    const v = rapprocherBalanceAgee(1_200_000, 1_500_000, 0);
    expect(v.ok).toBe(false);
    expect(v.description).toContain("Aucune ligne collective sans tiers");
  });

  it("le montant de l'écart est écrit à la française", () => {
    // `Intl` écrit l'espace fine insécable de la typographie française.
    const titre = rapprocherBalanceAgee(0, 1_500_000, 1).titre.replace(/[\u202f\u00a0]/g, " ");
    expect(titre).toBe("Écart de 1 500 000 FCFA");
  });
});

describe("P135 > la démo se réconcilie (mesure de bout en bout)", () => {
  it("un dossier dont tout l'encours porte un tiers tombe juste", () => {
    const entries = [piece("A", "2026-01-10", 1_000_000, 0, "t1")];
    const aged = agedBalance(entries, [tiers], new Date("2026-04-20T00:00:00Z"));
    const totalAge = aged.reduce((t, r) => t + r.total, 0);
    expect(rapprocherBalanceAgee(totalAge, 1_000_000, lignesCollectivesSansTiers(entries)).ok).toBe(true);
  });

  it("une ligne orpheline crée l'écart, et le verdict l'explique", () => {
    const entries = [piece("A", "2026-01-10", 1_000_000, 0, "t1"), piece("B", "2026-01-11", 250_000, 0, null)];
    const aged = agedBalance(entries, [tiers], new Date("2026-04-20T00:00:00Z"));
    const totalAge = aged.reduce((t, r) => t + r.total, 0);
    const verdict = rapprocherBalanceAgee(totalAge, 1_250_000, lignesCollectivesSansTiers(entries));
    expect(verdict.ok).toBe(false);
    expect(verdict.ecart).toBe(250_000);
    expect(verdict.description).toContain("1 ligne(s)");
  });
});

describe("P135 > l'écran affiche le verdict (garde de source)", () => {
  const page = lire("src/pages/Financials.tsx");

  it("le total de la balance âgée est confronté au solde des comptes collectifs", () => {
    expect(page).toContain("const verdictAge = rapprocherBalanceAgee(");
    expect(page).toContain('lignesCollectivesSansTiers(entries)');
    expect(page).toContain('r.code.startsWith("40") || r.code.startsWith("41")');
  });

  it("le verdict est rendu sur la carte, avec son ton", () => {
    expect(page).toContain("{verdictAge.ok ? <CheckCircle2 size={14}");
    expect(page).toContain("{verdictAge.titre}");
  });
});
