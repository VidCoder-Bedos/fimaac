/**
 * P43 — la liasse ne peut plus calculer un impôt différent de la page Fiscalité.
 *
 * Avant cette PR, `computeLiquidationIS` de `liasse.ts` refaisait la formule du
 * classeur (27 %, minimum de perception, troncature) de son côté, sans acomptes
 * lus au dossier et sans crédit antérieur. Deux implémentations, deux vérités.
 * Ce test verrouille l'unique source : `computeIsFiscal` de `lib/fiscalite.ts`.
 */
import { describe, expect, it } from "vitest";
import { computeLiquidationIS, computeLiquidationDP, computeResultatFiscal } from "../liasse";
import { computeIsFiscal, IS_PARAMS_DEFAUT, EMPTY_FISCAL_BASE, EMPTY_ADJUSTMENTS, roundDown } from "../fiscalite";

/** La référence : la liquidation telle que la page Fiscalité la produit. */
function reference(resultatFiscal: number, ca: number, acomptes = 0, creditAnterieur = 0) {
  return computeIsFiscal(
    resultatFiscal,
    { ...EMPTY_FISCAL_BASE, chiffreAffaires: ca, acomptesImpot: acomptes },
    IS_PARAMS_DEFAUT,
    EMPTY_ADJUSTMENTS,
    { creditAnterieur },
  );
}

describe("computeLiquidationIS — une seule liquidation", () => {
  it("reproduit exactement le dossier de démonstration (perte + minimum de perception)", () => {
    // CA 20 190 000, résultat −479 805, acomptes 520 000 versés au 441.
    const liq = computeLiquidationIS(-479_805, 520_000, 20_190_000);
    expect(liq.minimumPerception).toBe(201_900);
    expect(liq.impotCalcule).toBe(0);
    expect(liq.impotDu).toBe(201_900);
    expect(liq.acomptes).toBe(520_000);
    expect(liq.resteAPayer).toBe(0);
    expect(liq.creditReportable).toBe(318_100);
  });

  it("donne le même résultat que computeIsFiscal sur une grille de cas", () => {
    const cas: [number, number, number, number][] = [
      [-479_805, 20_190_000, 520_000, 0],
      [-500_000, 1_800_000, 0, 0], // CA sous le seuil → forfait 20 000
      [0, 2_000_000, 0, 0], // seuil inclus → forfait
      [0, 2_000_001, 0, 0], // un franc au-dessus → 1 % du CA
      [5_000_000, 50_000_000, 0, 0],
      [879_805, 12_000_000, 1_000_000, 250_000],
      [12_000, 8_000_000, 0, 0], // résultat positif mais IS < minimum
    ];
    for (const [resultat, ca, acomptes, credit] of cas) {
      const liasse = computeLiquidationIS(resultat, acomptes, ca, credit);
      const ref = reference(resultat, ca, acomptes, credit);
      expect(liasse.impotDu, `impôt dû (résultat ${resultat}, CA ${ca})`).toBe(ref.impotDu);
      expect(liasse.minimumPerception).toBe(ref.minimumPerception);
      expect(liasse.impotCalcule).toBe(ref.impotCalcule);
      expect(liasse.resteAPayer).toBe(ref.resteAPayer);
      expect(liasse.creditReportable).toBe(ref.creditReporte);
    }
  });

  it("reporte le crédit de l'exercice précédent et ne le perd pas", () => {
    // Impôt dû 201 900, acomptes 100 000, crédit antérieur 318 100 → plus rien à payer.
    const liq = computeLiquidationIS(-479_805, 100_000, 20_190_000, 318_100);
    expect(liq.impotDu).toBe(201_900);
    expect(liq.resteAPayer).toBe(0);
    // 418 100 disponibles − 201 900 dû = 216 200 encore reportables.
    expect(liq.creditReportable).toBe(216_200);
  });

  it("n'invente jamais un reste à payer négatif", () => {
    const liq = computeLiquidationIS(100_000, 5_000_000, 3_000_000);
    expect(liq.resteAPayer).toBe(0);
    expect(liq.creditReportable).toBeGreaterThan(0);
  });

  it("arrondit la base imposable au millier inférieur, comme la page Fiscalité", () => {
    // 879 805 → base 879 000 → 27 % = 237 330 → tronqué à la dizaine = 237 330.
    const liq = computeLiquidationIS(879_805, 12_000_000);
    expect(liq.impotCalcule).toBe(roundDown(879_000 * 0.27, -1));
    expect(liq.impotCalcule).toBe(237_330);
  });

  it("traite un exercice à zéro sans produire de montant fantôme", () => {
    const liq = computeLiquidationIS(0, 0, 0);
    expect(liq.impotDu).toBe(20_000); // minimum forfaitaire : l'IS minimum est dû
    expect(liq.resteAPayer).toBe(20_000);
    expect(liq.creditReportable).toBe(0);
  });
});

describe("computeResultatFiscal — même arithmétique que la fiscalité", () => {
  it("applique réintégrations et déductions puis arrondit au millier", () => {
    const r = computeResultatFiscal({
      resultatComptable: -479_805,
      reintegrations: 120_000,
      deductions: 40_000,
      deficitsReportables: 0,
      creditsReportables: 0,
      ajustementManuel: 0,
    });
    expect(r.resultatFiscalNet).toBe(-399_805);
    // Excel ROUNDDOWN tronque vers zéro : un négatif se rapproche de 0.
    expect(r.resultatFiscalArrondi).toBe(-399_000);
  });

  it("consomme les déficits reportables avant de rendre le résultat imposable", () => {
    const r = computeResultatFiscal({
      resultatComptable: 500_000,
      reintegrations: 0,
      deductions: 0,
      deficitsReportables: 300_000,
      creditsReportables: 0,
      ajustementManuel: 0,
    });
    expect(r.resultatFiscalNet).toBe(200_000);
    expect(r.resultatFiscalArrondi).toBe(200_000);
  });
});

describe("computeLiquidationDP — barème inchangé", () => {
  it("garde les quatre tranches et le solde du secteur commerce", () => {
    const dp = computeLiquidationDP("commerce", 20_190_000, 0, 100_000);
    expect(dp.caTotal).toBe(20_190_000);
    expect(dp.droitProportionnel).toBeGreaterThan(0);
    expect(dp.detail.length).toBeGreaterThan(0);
    expect(dp.tauxEffectif).toBeGreaterThan(0);
    // Le solde n'existe qu'au-delà du seuil saisi (F12 du classeur).
    expect(dp.solde).toBe(dp.resteAPayer - 100_000);
  });
});
