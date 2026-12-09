import { texteur } from "../i18n";
/**
 * P143 — Les tranches d'âge se règlent.
 *
 * Reste de la P132 : « tranches fixes (30/60/90), pas de paramétrage par
 * dossier ». Un cabinet qui relance à 15 jours ne lisait pas la même grille que
 * celle de l'écran. Ici, trois **bornes** décrivent la grille, trois grilles
 * réelles sont proposées, et l'écran comme le CSV disent celle qui est utilisée.
 *
 * Ce qui ne doit **jamais** changer avec la grille : le total d'un tiers. Seule
 * sa répartition bouge — c'est l'invariant de ce lot.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { libellesTranches, SEUILS_AGE, seuilsTranches, TRANCHES_AGE, trancheAge, type SeuilsAge } from "../ageBalance";
import { agedBalance, csvAged } from "../ledger";
import type { JournalEntry, ThirdParty } from "../types";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

const FINES: SeuilsAge = [15, 30, 45];

describe("P143 — la grille et ses libellés", () => {
  it("la grille par défaut n'a pas bougé (30 / 60 / 90)", () => {
    expect(libellesTranches()).toEqual(["Non échu", "0-30 j", "31-60 j", "61-90 j", "+90 j"]);
    expect(SEUILS_AGE).toEqual([30, 60, 90]);
  });

  it("chaque grille proposée a ses libellés, bornes incluses en haut", () => {
    expect(libellesTranches(FINES)).toEqual(["Non échu", "0-15 j", "16-30 j", "31-45 j", "+45 j"]);
    expect(libellesTranches([45, 90, 180])).toEqual(["Non échu", "0-45 j", "46-90 j", "91-180 j", "+180 j"]);
  });

  it("trois grilles, identifiants uniques, bornes croissantes", () => {
    expect(TRANCHES_AGE.map((t) => t.id)).toEqual(["30-60-90", "15-30-45", "45-90-180"]);
    for (const t of TRANCHES_AGE) {
      const [a, b, c] = t.seuils;
      expect(a).toBeLessThan(b);
      expect(b).toBeLessThan(c);
    }
  });

  it("une grille inconnue retombe sur le défaut, sans erreur", () => {
    expect(seuilsTranches("15-30-45")).toEqual(FINES);
    expect(seuilsTranches("une-grille-inventee")).toEqual(SEUILS_AGE);
    expect(seuilsTranches("")).toEqual(SEUILS_AGE);
  });
});

describe("P143 — à quelle tranche appartient un retard", () => {
  it("grille par défaut : bornes exactes, à cheval sur chaque seuil", () => {
    expect([-1, 0, 30, 31, 60, 61, 90, 91].map((j) => trancheAge(j))).toEqual([0, 1, 1, 2, 2, 3, 3, 4]);
  });

  it("grille fine : mêmes règles, autres bornes", () => {
    expect([-5, 0, 15, 16, 30, 31, 45, 46].map((j) => trancheAge(j, FINES))).toEqual([0, 1, 1, 2, 2, 3, 3, 4]);
  });
});

describe("P143 — l'invariant : la grille ne change pas le total", () => {
  const tiers = [{ id: "t1", code: "CLI001", name: "Client", collective: "4111", type: "customer", paymentTerms: "30 jours" }] as unknown as ThirdParty[];
  // Cinq factures non réglées, échéances très différentes (30 jours de conditions).
  const pieces = ["2026-01-05", "2026-03-10", "2026-05-20", "2026-08-01", "2026-10-15"].map((date, i) => ({
    id: `e${i}`, number: `VE-00${i}`, journalId: "j1", companyId: "c1", date, label: "Facture", reference: `F${i}`,
    status: "validated", updatedAt: "2026-11-30T10:00:00.000Z",
    lines: [{ id: `l${i}`, accountId: "4111", debit: 100_000, credit: 0, label: "", taxCode: null, thirdPartyId: "t1", analytic: null, letter: null }],
  })) as unknown as JournalEntry[];

  const now = new Date("2026-11-28T00:00:00.000Z");

  it("le total d'un tiers est le même quelle que soit la grille", () => {
    const totaux = [SEUILS_AGE, FINES, [45, 90, 180] as SeuilsAge].map((s) => agedBalance(pieces, tiers, now, s)[0].total);
    expect(new Set(totaux).size).toBe(1);
    expect(totaux[0]).toBe(500_000);
  });

  it("seule la répartition change — et elle change vraiment", () => {
    const parDefaut = agedBalance(pieces, tiers, now, SEUILS_AGE)[0].tranches;
    const fine = agedBalance(pieces, tiers, now, FINES)[0].tranches;
    expect(parDefaut).not.toEqual(fine);
    expect(parDefaut.reduce((s, v) => s + v, 0)).toBe(500_000);
    expect(fine.reduce((s, v) => s + v, 0)).toBe(500_000);
  });

  it("une grille de cinq tranches produit cinq cases, jamais plus", () => {
    for (const s of [SEUILS_AGE, FINES, [45, 90, 180] as SeuilsAge]) {
      expect(agedBalance(pieces, tiers, now, s)[0].tranches).toHaveLength(5);
    }
  });
});

describe("P143 — le CSV dit la grille qu'il a utilisée", () => {
  const rows = [{ tier: { name: "Client", type: "customer" }, total: 500_000, tranches: [0, 100_000, 0, 400_000, 0], open: [] }] as never;

  it("l'en-tête suit les seuils", () => {
    expect(csvAged(rows).split("\n")[0]).toBe('"Tiers";"Type";"Non échu";"0-30 j";"31-60 j";"61-90 j";"+90 j";"Total"');
    expect(csvAged(rows, FINES).split("\n")[0]).toContain('"16-30 j"');
  });

  it("une ligne par tiers, montants formatés tels qu'à l'écran", () => {
    const ligne = csvAged(rows).split("\n")[1];
    expect(ligne).toContain('"Client";"Client"');
    expect(ligne).toContain('"100\\u202f000"'.replace("\\u202f", "\u202f"));
    expect(ligne.endsWith('"500\u202f000"')).toBe(true);
  });
});

describe("P143 — l'écran règle la grille (gardes de source)", () => {
  const source = lire("src/pages/Financials.tsx");

  it("la grille vit dans l'adresse et pilote le calcul", () => {
    expect(source).toContain('useFiltreUrl("tranches", TRANCHES_AGE.map((t) => t.id), "30-60-90")');
    expect(source).toContain("const aged = agedBalance(entries, tiers, new Date(), seuils);");
  });

  it("l'en-tête du tableau et le CSV lisent la même grille", () => {
    // P148 — les en-têtes portent leur portée ; la garde suit la nouvelle balise.
    expect(source).toContain("{libellesTranchesAffiches.map((l) => <th scope=\"col\" key={l} className=\"px-3 py-2 text-right\">{l}</th>)}");
    expect(source).toContain("exportAgedCSV(aged, `balance_agee_${company.name}_${tranchesId}.csv`, seuils)");
    expect(source).toContain('aria-label={tr("agee.tranches")}');
    expect(texteur("fr")("agee.tranches")).toBe("Tranches de vieillissement");
    expect(texteur("en")("agee.tranches")).toBe("Ageing intervals");
  });
});
