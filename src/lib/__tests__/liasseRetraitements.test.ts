/**
 * P45 — la liasse retient les mêmes retraitements que la déclaration IS.
 *
 * Avant : la déclaration lisait `taxAdjustments` (`fiscalAdjustmentsFor`), la
 * liasse n'en lisait rien. Une réintégration de 700 000 changeait la base de la
 * déclaration sans changer celle de la feuille « Liquidation ».
 */
import { describe, expect, it } from "vitest";
import { adjustmentsForExercise, computeIsFiscal, IS_PARAMS_DEFAUT, EMPTY_ADJUSTMENTS } from "../fiscalite";
import { buildLiasseLiquidation } from "../liasseLiquidation";
import { computeLiquidationIS } from "../liasse";

type Adj = { type: "reintegration" | "deduction"; amount: number; exercise?: string; label?: string };

const LISTE: Adj[] = [
  { type: "reintegration", amount: 700_000, exercise: "2026", label: "Pénalités fiscales" },
  { type: "reintegration", amount: 149_000, exercise: "2025", label: "Autre exercice" },
  { type: "deduction", amount: 50_000, exercise: "2026", label: "Produit non imposable" },
  { type: "reintegration", amount: -80_000, exercise: "2026", label: "Saisie négative" },
];

const DEMO = [
  { code: "101", label: "Capital", debit: 0, credit: 20_000_000 },
  { code: "401", label: "Fournisseurs", debit: 0, credit: 6_999_805 },
  { code: "441", label: "État, IS", debit: 520_000, credit: 0 },
  { code: "521", label: "Banque", debit: 26_000_000, credit: 0 },
  { code: "601", label: "Achats", debit: 20_669_805, credit: 0 },
  { code: "701", label: "Ventes", debit: 0, credit: 20_190_000 },
];

describe("adjustmentsForExercise", () => {
  it("ne retient que l'exercice demandé", () => {
    expect(adjustmentsForExercise(LISTE, "2026")).toEqual({ reintegrations: 700_000, deductions: 50_000 });
    expect(adjustmentsForExercise(LISTE, "2025")).toEqual({ reintegrations: 149_000, deductions: 0 });
  });

  it("ignore un montant négatif saisi par erreur au lieu d'inverser le retraitement", () => {
    const seule = adjustmentsForExercise([{ type: "reintegration", amount: -80_000, exercise: "2026" }], "2026");
    expect(seule.reintegrations).toBe(0);
  });

  it("rend zéro quand l'exercice n'a aucun retraitement", () => {
    expect(adjustmentsForExercise(LISTE, "2024")).toEqual(EMPTY_ADJUSTMENTS);
  });
});

describe("la liasse retient les mêmes retraitements que la déclaration", () => {
  it("fait entrer les réintégrations dans la base de la feuille Liquidation", () => {
    const sans = buildLiasseLiquidation(DEMO);
    const ajust = adjustmentsForExercise(LISTE, "2026");
    const avec = buildLiasseLiquidation(DEMO, { adjustments: ajust });

    // −479 805 + 700 000 − 50 000 = 170 195 → arrondi 170 000.
    expect(avec.resultatFiscal).toBe(170_000);
    expect(sans.resultatFiscal).toBe(-479_000);
    expect(avec.lines.find((l) => l.ref === "D49")?.amount).toBe(700_000);
    expect(avec.lines.find((l) => l.ref === "D50")?.amount).toBe(50_000);
    // L'IS au taux reste sous le minimum de perception : l'impôt dû ne bouge pas.
    expect(avec.impotCalcule).toBe(45_900);
    expect(avec.impotDu).toBe(201_900);
  });

  it("donne exactement le même impôt dû que la liquidation de la liasse (P43)", () => {
    const ajust = adjustmentsForExercise(LISTE, "2026");
    const feuille = buildLiasseLiquidation(DEMO, { adjustments: ajust });
    const ref = computeIsFiscal(-479_805, { ...{ chiffreAffaires: 20_190_000, produits: 20_190_000, charges: 20_669_805, resultatComptable: -479_805, tvaCollectee: 0, tvaDeductible: 0, tvaDeductibleImmo: 0, acomptesImpot: 520_000 } }, IS_PARAMS_DEFAUT, ajust, {});
    expect(feuille.impotDu).toBe(ref.impotDu);
    expect(feuille.resteAPayer).toBe(ref.resteAPayer);
    expect(feuille.creditReporte).toBe(ref.creditReporte);

    const delegue = computeLiquidationIS(-479_805, 520_000, 20_190_000);
    expect(feuille.minimumPerception).toBe(delegue.minimumPerception);
  });

  it("un retraitement suffisant pour rendre le dossier bénéficiaire change l'impôt dû", () => {
    // −479 805 + 3 000 000 = 2 520 195 → 2 520 000 → 27 % = 680 400 > 201 900.
    const avec = buildLiasseLiquidation(DEMO, { adjustments: { reintegrations: 3_000_000, deductions: 0 } });
    expect(avec.resultatFiscal).toBe(2_520_000);
    expect(avec.impotCalcule).toBe(680_400);
    expect(avec.impotDu).toBe(680_400);
    expect(avec.resteAPayer).toBe(160_400);
  });
});
