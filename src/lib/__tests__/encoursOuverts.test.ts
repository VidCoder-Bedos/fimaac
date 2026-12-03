/**
 * P149 — Un seul calcul d'encours, deux présentations.
 *
 * Reste noté depuis la P134 : « balance âgée **et** échéancier : deux calculs
 * subsistent ». Les deux parcouraient les écritures, filtraient, compensaient et
 * projetaient — avec les mêmes règles recopiées, et aucune garantie qu'ils
 * tombent sur le même total. Ici, le moteur est unique : ces tests vérifient
 * qu'il tient les deux promesses à la fois (mêmes montants, même échéance, même
 * compensation) et que les deux écrans ne peuvent plus diverger.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { encoursParTiers } from "../encoursOuverts";
import { agedBalance, echeancier } from "../ledger";
import { seedDatabase } from "../seed";
import type { JournalEntry, ThirdParty } from "../types";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");
const NOW = new Date("2026-04-20T00:00:00Z");

const tiers = [
  { id: "t1", code: "CLI001", name: "Client Un", collective: "4111", type: "customer", paymentTerms: "30 jours" },
  { id: "t2", code: "FOU001", name: "Fournisseur Un", collective: "4011", type: "supplier", paymentTerms: "60 jours" },
] as unknown as ThirdParty[];

const ligne = (accountId: string, debit: number, credit: number, extra: { thirdPartyId?: string; letter?: string; label?: string } = {}) =>
  ({ id: `l-${accountId}-${debit}-${credit}-${extra.label ?? ""}`, accountId, debit, credit, label: extra.label ?? "Pièce", thirdPartyId: extra.thirdPartyId ?? null, letter: extra.letter ?? null });
const ecriture = (number: string, date: string, lignes: ReturnType<typeof ligne>[]): JournalEntry =>
  ({ id: `e-${number}`, number, journalId: "j1", companyId: "c1", date, label: "Pièce", reference: number, status: "validated", updatedAt: "2026-11-30T10:00:00.000Z", lines: lignes }) as unknown as JournalEntry;

// Facture de 100 000 le 10/01 (échéance 09/02) + règlement partiel de 40 000 le 10/02.
const ECRITURES = [
  ecriture("FA-1", "2026-01-10", [ligne("4111", 100_000, 0, { thirdPartyId: "t1", label: "Facture A" })]),
  ecriture("RE-1", "2026-02-10", [ligne("4111", 0, 40_000, { thirdPartyId: "t1", label: "Règlement A" })]),
  ecriture("FO-1", "2026-03-01", [ligne("4011", 0, 50_000, { thirdPartyId: "t2", label: "Facture fournisseur" })]),
  // Une ligne lettrée ne compte pas : le lettrage explicite a déjà dit son sort.
  ecriture("FA-2", "2026-01-15", [ligne("4111", 70_000, 0, { thirdPartyId: "t1", letter: "L1", label: "Déjà lettrée" })]),
  // Une écriture en brouillon non plus.
  { ...ecriture("BR-1", "2026-01-16", [ligne("4111", 90_000, 0, { thirdPartyId: "t1", label: "Brouillon" })]), status: "draft" } as JournalEntry,
];

describe("P149 — le moteur d'encours", () => {
  const [client, fournisseur] = encoursParTiers(ECRITURES, tiers, NOW);

  it("une facture partiellement réglée reste ouverte de son reste, à son échéance", () => {
    expect(client.pieces).toHaveLength(1);
    expect(client.pieces[0]).toMatchObject({ number: "FA-1", label: "Facture A", montant: 60_000, due: "2026-02-09" });
    expect(client.total).toBe(60_000);
  });

  it("le retard se compte depuis l'échéance du tiers, pas depuis la pièce", () => {
    // 09/02 → 20/04 : 70 jours (P132 : conditions du tiers « 30 jours »).
    expect(client.pieces[0].retard).toBe(70);
  });

  it("chaque pièce garde son identité : écriture et ligne", () => {
    expect(client.pieces[0].entryId).toBe("e-FA-1");
    expect(client.pieces[0].lineId).toBe("l-4111-100000-0-Facture A");
    expect(client.pieces[0].ref).toBe("e-FA-1:l-4111-100000-0-Facture A");
  });

  it("une ligne lettrée ou en brouillon ne crée pas d'encours", () => {
    expect(client.pieces.map((p) => p.number)).toEqual(["FA-1"]);
  });

  it("un fournisseur ouvert est un reste négatif (à payer), pas un zéro", () => {
    expect(fournisseur.total).toBe(-50_000);
    expect(fournisseur.pieces[0].montant).toBe(-50_000);
    expect(fournisseur.pieces[0].due).toBe("2026-04-30");
  });

  it("un tiers sans aucune ligne ouverte rend zéro pièce et un total nul", () => {
    const [troisieme] = encoursParTiers(ECRITURES, [{ id: "t9", collective: "4111", name: "Vierge", type: "customer" } as unknown as ThirdParty], NOW);
    expect(troisieme.pieces).toEqual([]);
    expect(troisieme.total).toBe(0);
  });
});

describe("P149 — les deux présentations ne peuvent plus diverger", () => {
  const aged = agedBalance(ECRITURES, tiers, NOW);
  const eche = echeancier(ECRITURES, tiers, NOW);

  it("même total par tiers : la balance âgée et l'échéancier tombent d'accord", () => {
    for (const t of tiers) {
      const parBalance = aged.find((r) => r.tier.id === t.id)?.total ?? 0;
      const parEcheancier = eche.filter((e) => e.tier === t.name).reduce((s, e) => s + e.amount, 0);
      expect(parBalance, t.name).toBe(parEcheancier);
    }
    expect(aged.find((r) => r.tier.id === "t1")?.total).toBe(60_000);
    expect(eche.filter((e) => e.tier === "Client Un").map((e) => e.amount)).toEqual([60_000]);
  });

  it("même nombre de pièces ouvertes des deux côtés", () => {
    for (const r of aged) {
      const pieces = eche.filter((e) => e.tier === r.tier.name);
      expect(r.open).toHaveLength(pieces.length);
    }
    expect(aged.flatMap((r) => r.open)).toHaveLength(eche.length);
  });

  it("les tranches de la balance âgée somment le total, pièce par pièce", () => {
    for (const r of aged) {
      expect(r.tranches.reduce((s, v) => s + v, 0)).toBe(r.total);
    }
    // 70 jours de retard → dernière tranche (+90 j de la grille par défaut est
    // 61-90 j : la 4ᵉ), pas « non échu ».
    expect(aged[0].tranches.slice(0, 3)).toEqual([0, 0, 0]);
    expect(aged[0].tranches[3]).toBe(60_000);
  });

  it("l'échéancier garde les jours **restants** (négatif = en retard), la balance le retard", () => {
    expect(eche.find((e) => e.number === "FA-1")).toMatchObject({ days: -70, overdue: true });
    expect(eche.find((e) => e.number === "FO-1")).toMatchObject({ days: 10, overdue: false });
    expect(aged[0].open[0].days).toBe(70);
  });

  it("l'échéancier reste trié par échéance, tous tiers confondus", () => {
    expect(eche.map((e) => e.due)).toEqual([...eche.map((e) => e.due)].sort());
  });
});

describe("P149 — sur la démonstration", () => {
  it("les encours des deux écrans coïncident pour chaque fiche du dossier", () => {
    const db = seedDatabase();
    const company = db.companies[0];
    const entries = db.entries.filter((e) => e.companyId === company.id);
    const fiches = db.tiers.filter((t) => t.companyId === company.id);
    const now = new Date("2026-11-30T00:00:00Z");
    const aged = agedBalance(entries, fiches, now);
    const eche = echeancier(entries, fiches, now);
    expect(aged.length).toBeGreaterThan(0);
    for (const r of aged) {
      const parEcheancier = eche.filter((e) => e.tier === r.tier.name).reduce((s, e) => s + e.amount, 0);
      expect(parEcheancier, r.tier.name).toBe(r.total);
    }
    // Et la somme générale des deux présentations est la même.
    const totalBalance = aged.reduce((s, r) => s + r.total, 0);
    const totalEche = eche.reduce((s, e) => s + e.amount, 0);
    expect(totalEche).toBe(totalBalance);
    expect(Math.abs(totalBalance)).toBeGreaterThan(0);
  });
});

describe("P149 — un seul calcul (gardes de source)", () => {
  const ledger = lire("src/lib/ledger.ts");
  const moteur = lire("src/lib/encoursOuverts.ts");

  it("les deux fonctions publiques lisent le même moteur", () => {
    expect(ledger.split("encoursParTiers(entries, tiers, now)").length - 1).toBe(2);
  });

  it("plus aucune boucle sur les écritures dans le grand livre", () => {
    const debut = ledger.indexOf("export function agedBalance(");
    const fin = ledger.indexOf("/**\n * Export FEC");
    const bloc = ledger.slice(debut, fin);
    expect(bloc).not.toContain("for (const e of entries)");
    expect(bloc).not.toContain("compenserOuverts(");
  });

  it("le moteur, lui, porte l'échéance, la compensation et le retard", () => {
    expect(moteur).toContain("due: echeanceDuTiers(e.date, tier.paymentTerms)");
    expect(moteur).toContain("const restes = compenserOuverts(pieces.map((p) => p.ouvert));");
    expect(moteur).toContain("retard: joursDeRetard(reste.due, now)");
  });

  it("les écrans lisent toujours les deux présentations, pas le moteur", () => {
    const ecran = lire("src/pages/Financials.tsx");
    expect(ecran).toContain("const aged = agedBalance(entries, tiers");
    expect(ecran).toContain("const eche = echeancier(entries, tiers);");
  });
});
