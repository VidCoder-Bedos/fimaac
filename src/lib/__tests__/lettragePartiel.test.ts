/**
 * P150 — Le lettrage partiel se déclare, il ne se devine pas.
 *
 * Promesse 17. Une ligne se lettrait **en entier** : une facture de 100 000
 * réglée par 60 000 ne pouvait pas être lettrée, l'écran se contentait d'afficher
 * « écart : 40 000 » et laissait la compensation FIFO (P133) faire un règlement
 * implicite que personne ne relisait.
 *
 * Règle : on ne lettre à moitié que si on le dit ; le côté le plus petit part en
 * entier, l'autre du plus ancien au plus récent ; le reste est **annoncé**, et il
 * reste ouvert dans les encours.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { montantLettre, montantOuvert, repartirLettrage } from "../lettragePartiel";
import { encoursParTiers } from "../encoursOuverts";
import { agedBalance, echeancier } from "../ledger";
import { partitionnerEnCours } from "../encoursParTiers";
import { seedDatabase } from "../seed";
import type { JournalEntry, JournalEntryLine, ThirdParty } from "../types";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");
const NOW = new Date("2026-06-30T00:00:00Z");

describe("P150 — la répartition d'un lettrage", () => {
  it("deux côtés égaux : tout est lettré, rien n'est partiel", () => {
    const r = repartirLettrage([
      { ref: "f1", date: "2026-01-10", montant: 100_000 },
      { ref: "r1", date: "2026-02-10", montant: -100_000 },
    ]);
    expect(r.allocations).toEqual([{ ref: "f1", lettre: 100_000 }, { ref: "r1", lettre: 100_000 }]);
    expect(r.reste).toBe(0);
    expect(r.partiel).toBe(false);
  });

  it("facture 100 000, règlement 60 000 : le règlement part en entier, la facture à moitié", () => {
    const r = repartirLettrage([
      { ref: "f1", date: "2026-01-10", montant: 100_000 },
      { ref: "r1", date: "2026-02-10", montant: -60_000 },
    ]);
    expect(r.allocations).toEqual([{ ref: "f1", lettre: 60_000 }, { ref: "r1", lettre: 60_000 }]);
    expect(r.reste).toBe(40_000);
    expect(r.partiel).toBe(true);
  });

  it("côté qui déborde : du plus ancien au plus récent, la dernière ligne n'est lettrée qu'en partie", () => {
    const r = repartirLettrage([
      { ref: "f1", date: "2026-01-10", montant: 300_000 },
      { ref: "f2", date: "2026-02-10", montant: 400_000 },
      { ref: "r1", date: "2026-03-10", montant: -500_000 },
    ]);
    expect(r.allocations).toEqual([
      { ref: "f1", lettre: 300_000 },
      { ref: "f2", lettre: 200_000 },
      { ref: "r1", lettre: 500_000 },
    ]);
    expect(r.reste).toBe(200_000);
    expect(r.partiel).toBe(true);
  });

  it("une seule sorte de lignes ne se lettre pas — et ne s'appelle pas « partiel »", () => {
    const r = repartirLettrage([{ ref: "f1", date: "2026-01-10", montant: 100_000 }]);
    expect(r.allocations).toEqual([]);
    expect(r.reste).toBe(100_000);
    expect(r.partiel).toBe(false);
  });

  it("les lignes laissées de côté ne reçoivent rien", () => {
    const r = repartirLettrage([
      { ref: "f1", date: "2026-01-10", montant: 100_000 },
      { ref: "f2", date: "2026-02-10", montant: 90_000 },
      { ref: "r1", date: "2026-03-10", montant: -50_000 },
    ]);
    expect(r.allocations.find((a) => a.ref === "f2")).toBeUndefined();
    expect(r.reste).toBe(140_000);
  });
});

describe("P150 — ce que la ligne garde", () => {
  const ligne = (debit: number, credit: number, extra: Partial<JournalEntryLine> = {}): JournalEntryLine =>
    ({ id: "l1", accountId: "4111", label: "", debit, credit, taxCode: null, thirdPartyId: "t1", analytic: null, ...extra });

  it("lettrée en entier : rien n'est ouvert", () => {
    expect(montantLettre(ligne(100_000, 0, { letter: "A" }))).toBe(100_000);
    expect(montantOuvert(ligne(100_000, 0, { letter: "A" }))).toBe(0);
  });

  it("partiellement lettrée : la part lettrée sort, le reste reste ouvert", () => {
    const l = ligne(100_000, 0, { letter: "A", letteredAmount: 60_000 });
    expect(montantLettre(l)).toBe(60_000);
    expect(montantOuvert(l)).toBe(40_000);
  });

  it("le signe du reste suit celui de la ligne (un avoir reste un avoir)", () => {
    const l = ligne(0, 50_000, { letter: "B", letteredAmount: 20_000 });
    expect(montantLettre(l)).toBe(20_000);
    expect(montantOuvert(l)).toBe(-30_000);
  });

  it("non lettrée : ouverte en entier, quel que soit le montant déclaré", () => {
    const l = ligne(100_000, 0, { letter: null, letteredAmount: 60_000 });
    expect(montantLettre(l)).toBe(0);
    expect(montantOuvert(l)).toBe(100_000);
  });

  it("un montant déclaré plus grand que la ligne retombe sur la ligne entière", () => {
    const l = ligne(100_000, 0, { letter: "A", letteredAmount: 150_000 });
    expect(montantLettre(l)).toBe(100_000);
    expect(montantOuvert(l)).toBe(0);
  });
});

describe("P150 — l'encours suit le lettrage partiel", () => {
  const tiers = [{ id: "t1", code: "CLI001", name: "Client Un", collective: "4111", type: "customer", paymentTerms: "30 jours" }] as unknown as ThirdParty[];
  const ecriture = (id: string, date: string, ligne: Partial<JournalEntryLine>): JournalEntry =>
    ({
      id, number: id, journalId: "j1", companyId: "c1", date, label: "Pièce", reference: id, status: "validated", updatedAt: "2026-06-30T10:00:00.000Z",
      lines: [{ id: `l-${id}`, accountId: "4111", label: "Pièce", debit: 0, credit: 0, taxCode: null, thirdPartyId: "t1", analytic: null, ...ligne }],
    }) as unknown as JournalEntry;

  it("une facture lettrée à 60 % laisse 40 % dans l'encours, à son échéance", () => {
    const entries = [ecriture("FA-1", "2026-01-10", { debit: 100_000, letter: "A", letteredAmount: 60_000 })];
    const [encours] = encoursParTiers(entries, tiers, NOW);
    expect(encours.pieces).toHaveLength(1);
    expect(encours.pieces[0]).toMatchObject({ montant: 40_000, due: "2026-02-09" });
    expect(encours.total).toBe(40_000);
  });

  it("la balance âgée et l'échéancier ne voient que ce reste (P149 tient)", () => {
    const entries = [ecriture("FA-1", "2026-01-10", { debit: 100_000, letter: "A", letteredAmount: 60_000 })];
    const aged = agedBalance(entries, tiers, NOW);
    const eche = echeancier(entries, tiers, NOW);
    expect(aged[0].total).toBe(40_000);
    expect(eche).toHaveLength(1);
    expect(eche[0].amount).toBe(40_000);
    expect(aged[0].tranches.reduce((s, v) => s + v, 0)).toBe(eche[0].amount);
  });

  it("lettrage entier : plus rien dans l'encours (comportement P96 intact)", () => {
    const entries = [ecriture("FA-1", "2026-01-10", { debit: 100_000, letter: "A" })];
    expect(encoursParTiers(entries, tiers, NOW)[0].pieces).toEqual([]);
  });

  it("délettrer rend la ligne ouverte en entier", () => {
    const entaille = ecriture("FA-1", "2026-01-10", { debit: 100_000, letter: null, letteredAmount: null });
    expect(encoursParTiers([entaille], tiers, NOW)[0].total).toBe(100_000);
  });

  it("la réconciliation compte la part lettrée, pas la ligne entière", () => {
    const entries = [ecriture("FA-1", "2026-01-10", { debit: 100_000, letter: "A", letteredAmount: 60_000 })];
    const aged = agedBalance(entries, tiers, NOW);
    const p = partitionnerEnCours(entries, tiers, aged.map((r) => ({ id: r.tier.id, total: r.total })));
    const fiche = p.parTiers[0];
    expect(fiche.ecart).toBe(60_000);
    // `Intl.NumberFormat("fr-FR")` écrit une espace fine insécable : on normalise.
    const motif = fiche.motifs.join(" ").replace(/[\u202f\u00a0]/g, " ");
    expect(motif).toContain("60 000");
    expect(motif).toContain("lettrées");
  });
});

describe("P150 — l'écran (gardes de source)", () => {
  const page = lire("src/pages/Accounting.tsx");
  const actions = lire("src/lib/actions.ts");
  const bloc = page.slice(page.indexOf("function LettrageView("), page.indexOf("/* ---------------- Tiers ---------------- */"));

  it("le lettrage partiel est une case explicite, jamais un écart toléré en silence", () => {
    expect(bloc).toContain('aria-label="Lettrer partiellement (le reste reste ouvert)"');
    expect(bloc).toContain("const peutLettrer = sel.size >= 2 && letter !== \"\" && (ecart === 0 || (partiel && (repartition?.allocations.length ?? 0) > 0));");
    expect(bloc).not.toContain("disabled={sel.size < 2 || !letter || ecart !== 0}");
  });

  it("le bouton dit pourquoi il est désactivé", () => {
    expect(bloc).toContain("L'écart doit être nul, ou cocher « Lettrage partiel »");
  });

  it("le reste est annoncé avant le clic", () => {
    expect(bloc).toContain("Lettrage partiel : {repartition.allocations.length} ligne(s) lettrée(s), reste ouvert {fcfa(repartition.reste)}");
  });

  it("l'action n'écrit un montant partiel que s'il est inférieur à la ligne", () => {
    expect(actions).toContain("l.letteredAmount = t.montant !== undefined && t.montant > 0 && t.montant < total ? t.montant : null;");
    expect(actions).toContain("l.letteredAmount = null;");
  });
});

describe("P150 — démonstration", () => {
  it("aucune ligne de la démo n'est partielle : le comportement des dossiers existants ne bouge pas", () => {
    const db = seedDatabase();
    const partielles = db.entries.flatMap((e) => e.lines).filter((l) => (l.letteredAmount ?? 0) > 0);
    expect(partielles).toEqual([]);
    const fiches = db.tiers.filter((t) => t.companyId === db.companies[0].id);
    const entries = db.entries.filter((e) => e.companyId === db.companies[0].id);
    const now = new Date("2026-11-30T00:00:00Z");
    const aged = agedBalance(entries, fiches, now);
    const eche = echeancier(entries, fiches, now);
    const total = aged.reduce((s, r) => s + r.total, 0);
    expect(eche.reduce((s, e) => s + e.amount, 0)).toBe(total);
  });
});
