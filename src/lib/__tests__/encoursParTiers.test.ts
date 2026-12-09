import { texteur } from "../i18n";
/**
 * P140 — L'écart de la balance âgée a un nom : le tiers.
 *
 * La P135 savait dire « une ligne sans tiers l'explique » ou « rien ne
 * l'explique ». Entre les deux, elle ne nommait **aucune fiche**. Ici, la
 * partition du solde collectif est exhaustive — fiches, sans tiers, tiers
 * inconnus — et chaque écart de fiche porte une cause constatée, ou aucune.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { partitionnerEnCours } from "../encoursParTiers";
import { lignesCollectivesSansTiers, rapprocherBalanceAgee } from "../rapprochementAgee";
import { agedBalance } from "../ledger";
import { trialBalance } from "../accounting";
import { seedDatabase } from "../seed";
import type { JournalEntry, ThirdParty } from "../types";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");
const r2 = (n: number) => Math.round(n * 100) / 100;

const tiers = [
  { id: "t1", code: "CLI001", name: "Client Un", collective: "4111", type: "customer" },
  { id: "t2", code: "FOU001", name: "Fournisseur Un", collective: "4011", type: "supplier" },
  { id: "t3", code: "CLI002", name: "Client Deux", collective: "4111", type: "customer" },
] as unknown as ThirdParty[];

interface Ligne {
  accountId: string;
  debit?: number;
  credit?: number;
  thirdPartyId?: string | null;
  letter?: string | null;
}

const ecriture = (number: string, lignes: Ligne[], status = "validated"): JournalEntry =>
  ({
    id: `e-${number}`,
    number,
    journalId: "j1",
    companyId: "c1",
    date: "2026-03-05",
    label: "Pièce",
    reference: number,
    status,
    updatedAt: "2026-09-30T10:00:00.000Z",
    lines: lignes.map((l, i) => ({
      id: `l-${number}-${i}`,
      accountId: l.accountId,
      debit: l.debit ?? 0,
      credit: l.credit ?? 0,
      label: "",
      taxCode: null,
      thirdPartyId: l.thirdPartyId ?? null,
      analytic: null,
      letter: l.letter ?? null,
    })),
  }) as unknown as JournalEntry;

describe("P140 — la partition est exhaustive", () => {
  const ENTREES = [
    ecriture("VE-001", [{ accountId: "4111", debit: 100_000, thirdPartyId: "t1" }]),
    ecriture("VE-002", [{ accountId: "4111", debit: 500_000, thirdPartyId: "t2" }]), // t2 n'est pas sur 4111 : imputation
    ecriture("VE-003", [{ accountId: "4011", credit: 80_000, thirdPartyId: "t2" }]),
    ecriture("VE-004", [{ accountId: "4111", debit: 30_000 }]), // sans tiers
    ecriture("VE-005", [{ accountId: "4111", debit: 12_000, thirdPartyId: "t404" }]), // tiers inconnu
    ecriture("VE-006", [{ accountId: "4111", debit: 999_000, thirdPartyId: "t3" }], "draft"), // brouillon : ignoré
  ];

  it("fiches + sans tiers + tiers inconnus couvrent exactement le solde collectif", () => {
    const p = partitionnerEnCours(ENTREES, tiers, [{ id: "t1", total: 100_000 }]);
    const soldeCollectif = ENTREES.filter((e) => e.status === "validated")
      .flatMap((e) => e.lines)
      .filter((l) => l.accountId.startsWith("40") || l.accountId.startsWith("41"))
      .reduce((s, l) => s + l.debit - l.credit, 0);
    // t1 solde 100 000 ; t2 500 000 - 80 000 ; sans tiers 30 000 ; inconnu 12 000.
    expect(p.sansTiers).toBe(30_000);
    expect(p.tiersInconnus).toBe(12_000);
    expect(r2(p.soldeFiches + p.sansTiers + p.tiersInconnus)).toBe(r2(soldeCollectif));
  });

  it("une fiche dont la balance âgée couvre le grand livre n'apparaît pas", () => {
    const p = partitionnerEnCours(ENTREES, tiers, [{ id: "t1", total: 100_000 }]);
    expect(p.parTiers.find((f) => f.id === "t1")).toBeUndefined();
  });

  it("une ligne imputée à un autre compte que son collectif est nommée comme telle", () => {
    const p = partitionnerEnCours(ENTREES, tiers, []);
    const t2 = p.parTiers.find((f) => f.id === "t2")!;
    expect(t2.solde).toBe(420_000);
    expect(t2.encours).toBe(0);
    expect(t2.ecart).toBe(420_000);
    expect(t2.motifs.join(" ")).toContain("imputés au compte 4111");
    expect(t2.motifs.join(" ")).toContain("collectif 4011");
  });

  it("le brouillon n'entre dans aucun seau", () => {
    const p = partitionnerEnCours(ENTREES, tiers, []);
    expect(p.parTiers.find((f) => f.id === "t3")).toBeUndefined();
  });
});

describe("P140 — chaque écart a une cause, ou aucune", () => {
  it("des lignes lettrées expliquent l'écart, et le disent", () => {
    const e = [ecriture("VE-001", [{ accountId: "4111", debit: 100_000, thirdPartyId: "t1", letter: "A" }])];
    const [f] = partitionnerEnCours(e, tiers, []).parTiers;
    expect(f.ecart).toBe(100_000);
    expect(f.motifs[0]).toContain("lettrées");
    expect(f.motifs[0]).toContain("lettrage sort de la balance âgée");
  });

  it("deux causes se cumulent, dans l'ordre lettrage puis imputation", () => {
    const e = [
      ecriture("VE-001", [{ accountId: "4111", debit: 100_000, thirdPartyId: "t1", letter: "A" }]),
      ecriture("VE-002", [{ accountId: "411", debit: 40_000, thirdPartyId: "t1" }]),
    ];
    const [f] = partitionnerEnCours(e, tiers, []).parTiers;
    expect(f.ecart).toBe(140_000);
    expect(f.motifs).toHaveLength(2);
    expect(f.motifs[0]).toContain("lettrées");
    expect(f.motifs[1]).toContain("imputés au compte 411");
  });

  it("sans cause constatée, la fiche ne raconte pas d'histoire", () => {
    // Balance âgée à 0 pour 50 000 au grand livre : rien ne l'explique ici.
    const e = [ecriture("VE-001", [{ accountId: "4111", debit: 50_000, thirdPartyId: "t1" }])];
    const [f] = partitionnerEnCours(e, tiers, []).parTiers;
    expect(f.ecart).toBe(50_000);
    expect(f.motifs).toEqual([]);
  });

  it("les fiches sortent du plus gros écart au plus petit, puis par code", () => {
    const e = [
      ecriture("VE-001", [{ accountId: "4111", debit: 10_000, thirdPartyId: "t1" }]),
      ecriture("VE-002", [{ accountId: "4011", debit: 90_000, thirdPartyId: "t2" }]),
      ecriture("VE-003", [{ accountId: "4111", debit: 10_000, thirdPartyId: "t3" }]),
    ];
    expect(partitionnerEnCours(e, tiers, []).parTiers.map((f) => f.code)).toEqual(["FOU001", "CLI001", "CLI002"]);
  });

  it("la balance âgée peut porter plus que le grand livre : l'écart est signé", () => {
    const p = partitionnerEnCours([], tiers, [{ id: "t1", total: 25_000 }]);
    expect(p.parTiers[0].ecart).toBe(-25_000);
    expect(p.parTiers[0].motifs).toEqual([]);
  });
});

describe("P140 — la démonstration et le pont avec la P135", () => {
  it("l'écart global = écarts des fiches + lignes sans tiers + tiers inconnus", () => {
    const db = seedDatabase();
    const companyId = db.companies[0].id;
    const entries = db.entries.filter((e) => e.companyId === companyId);
    const fiches = db.tiers.filter((t) => t.companyId === companyId);
    const aged = agedBalance(entries, fiches);
    const totalAgee = aged.reduce((s, r) => s + r.total, 0);
    const collectifs = trialBalance(entries, db.accounts)
      .filter((r) => r.code.startsWith("40") || r.code.startsWith("41"))
      .reduce((s, r) => s + r.soldeDebit - r.soldeCredit, 0);
    const verdict = rapprocherBalanceAgee(totalAgee, collectifs, lignesCollectivesSansTiers(entries));
    const partition = partitionnerEnCours(entries, fiches, aged.map((r) => ({ id: r.tier.id, total: r.total })));

    expect(r2(partition.ecartParTiers + partition.sansTiers + partition.tiersInconnus)).toBe(r2(verdict.ecart));
  });

  it("sur la démonstration, les fiches nommées expliquent un écart s'il existe", () => {
    const db = seedDatabase();
    const companyId = db.companies[0].id;
    const entries = db.entries.filter((e) => e.companyId === companyId);
    const fiches = db.tiers.filter((t) => t.companyId === companyId);
    const aged = agedBalance(entries, fiches);
    const partition = partitionnerEnCours(entries, fiches, aged.map((r) => ({ id: r.tier.id, total: r.total })));
    // Chaque fiche nommée porte un écart non nul et une compatibilité de type lisible.
    for (const f of partition.parTiers) {
      expect(f.ecart).not.toBe(0);
      expect(f.code.length).toBeGreaterThan(0);
    }
    expect(partition.parTiers.length + partition.sansTiers + partition.tiersInconnus).toBeGreaterThanOrEqual(0);
  });
});

describe("P140 — l'écran nomme les fiches (garde de source)", () => {
  const source = lire("src/pages/Financials.tsx");

  it("la partition est calculée avec la balance âgée de l'écran", () => {
    expect(source).toContain("const partition = partitionnerEnCours(entries, tiers, aged.map((r) => ({ id: r.tier.id, total: r.total })), undefined, langue);");
  });

  it("l'écart n'est détaillé que s'il existe, et il se tait s'il n'a pas de nom", () => {
    expect(source).toContain("{!verdictAge.ok && (");
    expect(source).toContain('tr("agee.aucuneFiche")');
    expect(source).toContain('tr("agee.aucuneCause")');
    expect(texteur("fr")("agee.aucuneFiche")).toContain("Aucune fiche n'explique l'écart");
    expect(texteur("fr")("agee.aucuneCause")).toContain("aucune cause nommée");
    expect(texteur("en")("agee.aucuneCause")).toContain("no identified cause");
    expect(source).toContain("{partition.parTiers.slice(0, 3).map((f) => (");
  });

  it("les seaux hors fiches sont annoncés", () => {
    expect(source).toContain("partition.sansTiers");
    expect(source).toContain("partition.tiersInconnus");
  });
});
