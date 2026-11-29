/**
 * P36 — Acomptes d'IS, reste à payer et crédit d'impôt reportable.
 *
 * Jusqu'ici la déclaration annonçait l'IMPÔT DÛ, jamais ce qui RESTE à payer :
 * un contribuable ayant versé 520 000 d'acomptes recevait une déclaration de
 * 201 900 à payer — l'argent sortait deux fois. Ces tests figent la chaîne :
 *
 *   reste à payer  = max(0, IS dû − acomptes du 441 − crédit de l'exercice N−1)
 *   crédit reporté = max(0, acomptes + crédit antérieur − IS dû)
 *
 * Chaque cas est calculable à la main (minimum de perception = 1 % du CA).
 */
import { describe, it, expect } from "vitest";
import {
  computeIsFiscal,
  fiscalBaseFromMoves,
  IS_PARAMS_DEFAUT,
  type FiscalBase,
  type Mouvement,
} from "../fiscalite";
import { seedDatabase } from "../seed";
import { trialBalance } from "../accounting";
import { CHART_OF_ACCOUNTS } from "../chart";
import { runEngine } from "../engine";

const vide = (over: Partial<FiscalBase> = {}): FiscalBase => ({
  chiffreAffaires: 0,
  produits: 0,
  charges: 0,
  resultatComptable: 0,
  tvaCollectee: 0,
  tvaDeductible: 0,
  tvaDeductibleImmo: 0,
  acomptesImpot: 0,
  ...over,
});

/** CA du dossier de démonstration : minimum de perception = 20 190 000 × 1 % = 201 900. */
const CA_DEMO = 20_190_000;
const IS_MIN_DEMO = 201_900;

describe("P36 > lecture des acomptes au compte 441", () => {
  it("cumule 441xxx au débit (versé) et au crédit (dette)", () => {
    const moves = new Map<string, Mouvement>([
      ["441100", { debit: 300_000, credit: 100_000 }],
      ["441200", { debit: 50_000, credit: 0 }],
    ]);
    expect(fiscalBaseFromMoves(moves).acomptesImpot).toBe(250_000);
  });

  it("un 441 créditeur rend le solde négatif, plafonné à 0 au calcul", () => {
    const moves = new Map<string, Mouvement>([["441100", { debit: 100_000, credit: 250_000 }]]);
    const base = fiscalBaseFromMoves(moves);
    expect(base.acomptesImpot).toBe(-150_000); // la base dit la vérité comptable…
    const is = computeIsFiscal(0, base);
    expect(is.acomptes).toBe(0); // …le calcul ne s'en sert pas pour réduire l'impôt
    expect(is.resteAPayer).toBe(is.impotDu);
  });

  it("le dossier de démonstration porte bien 520 000 d'acomptes", () => {
    const db = seedDatabase();
    const companyId = db.companies[0].id;
    const entries = db.entries.filter((e) => e.companyId === companyId && e.status === "validated");
    const rows = trialBalance(entries, CHART_OF_ACCOUNTS as never);
    const moteur = runEngine(rows, [], CHART_OF_ACCOUNTS as never, {}).fiscalite;
    // Le moteur hérite de la base : il voit l'acompte, donc reste à payer nul.
    expect(moteur.is.acomptes).toBe(520_000);
    expect(moteur.is.resteAPayer).toBe(0);
    expect(moteur.is.creditReporte).toBe(318_100);
  });
});

describe("P36 > reste à payer et crédit reportable", () => {
  it("acomptes insuffisants : reste à payer = IS dû − acomptes", () => {
    const is = computeIsFiscal(0, vide({ chiffreAffaires: CA_DEMO, acomptesImpot: 100_000 }));
    expect(is.impotDu).toBe(IS_MIN_DEMO);
    expect(is.resteAPayer).toBe(101_900);
    expect(is.creditReporte).toBe(0);
  });

  it("acomptes excédentaires : rien à payer, l'excédent devient un crédit", () => {
    const is = computeIsFiscal(0, vide({ chiffreAffaires: CA_DEMO, acomptesImpot: 520_000 }));
    expect(is.impotDu).toBe(IS_MIN_DEMO);
    expect(is.acomptes).toBe(520_000);
    expect(is.resteAPayer).toBe(0);
    expect(is.creditReporte).toBe(318_100);
  });

  it("le crédit de l'exercice précédent s'ajoute aux acomptes avant de conclure", () => {
    const is = computeIsFiscal(
      0,
      vide({ chiffreAffaires: CA_DEMO, acomptesImpot: 100_000 }),
      IS_PARAMS_DEFAUT,
      undefined,
      { creditAnterieur: 150_000 },
    );
    expect(is.creditAnterieur).toBe(150_000);
    expect(is.resteAPayer).toBe(0); // 201 900 − 100 000 − 150 000 < 0
    expect(is.creditReporte).toBe(48_100); // 250 000 − 201 900
  });

  it("sans aucun versement, le reste à payer est l'impôt dû entier", () => {
    const is = computeIsFiscal(0, vide({ chiffreAffaires: CA_DEMO }));
    expect(is.resteAPayer).toBe(IS_MIN_DEMO);
    expect(is.creditReporte).toBe(0);
  });

  it("le crédit d'une année se consomme l'année suivante, jamais deux fois", () => {
    const an1 = computeIsFiscal(0, vide({ chiffreAffaires: CA_DEMO, acomptesImpot: 520_000 }));
    expect(an1.creditReporte).toBe(318_100);

    // Année 2 : même impôt, aucun acompte versé, le crédit de l'an 1 s'impute.
    const an2 = computeIsFiscal(
      0,
      vide({ chiffreAffaires: CA_DEMO }),
      IS_PARAMS_DEFAUT,
      undefined,
      { creditAnterieur: an1.creditReporte },
    );
    expect(an2.resteAPayer).toBe(0);
    expect(an2.creditReporte).toBe(116_200); // 318 100 − 201 900

    // Année 3 : le reliquat s'épuise et l'impôt redevient exigible.
    const an3 = computeIsFiscal(
      0,
      vide({ chiffreAffaires: CA_DEMO }),
      IS_PARAMS_DEFAUT,
      undefined,
      { creditAnterieur: an2.creditReporte },
    );
    expect(an3.resteAPayer).toBe(85_700); // 201 900 − 116 200
    expect(an3.creditReporte).toBe(0);
  });

  it("aucun montant négatif ne sort du calcul", () => {
    const is = computeIsFiscal(
      0,
      vide({ chiffreAffaires: CA_DEMO, acomptesImpot: -50_000 }),
      IS_PARAMS_DEFAUT,
      undefined,
      { creditAnterieur: -10_000 },
    );
    expect(is.acomptes).toBe(0);
    expect(is.creditAnterieur).toBe(0);
    expect(is.resteAPayer).toBe(IS_MIN_DEMO);
    expect(is.creditReporte).toBe(0);
  });
});
