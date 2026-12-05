/**
 * P46 — un déficit fiscal n'est plus perdu.
 *
 * `TaxDeclaration.base` était bornée à zéro (`Math.max(0, …)`) : le déficit de
 * l'exercice n'était stocké nulle part, donc jamais reporté. L'exercice suivant
 * repartait d'une base pleine, et l'impôt était payé sur un bénéfice qui avait
 * déjà été effacé par les pertes antérieures.
 */
import { describe, expect, it } from "vitest";
import {
  computeIsFiscal,
  deficitsReportablesAt,
  IS_PARAMS_DEFAUT,
  EMPTY_ADJUSTMENTS,
  EMPTY_FISCAL_BASE,
  type DeclarationFiscale,
} from "../fiscalite";
import { buildLiasseLiquidation } from "../liasseLiquidation";
import { seedDatabase } from "../seed";
import { getDB, mutate, attendreMutations } from "../store";
import { ensureFiscalYear, generateIsDeclaration } from "../actions";

const base = (ca: number, resultat: number) => ({ ...EMPTY_FISCAL_BASE, chiffreAffaires: ca, resultatComptable: resultat });
const sleep = () => attendreMutations();

describe("deficitsReportablesAt — chaînage des reports", () => {
  const D = (year: number, resultatFiscal: number): DeclarationFiscale => ({
    taxCode: "IS",
    periodLabel: `Exercice ${year}`,
    resultatFiscal,
  });

  it("cumule les déficits et les consomme par les bénéfices suivants", () => {
    const list = [D(2023, -1_000_000), D(2024, 400_000), D(2025, -200_000)];
    expect(deficitsReportablesAt(list, "2026")).toBe(800_000);
    expect(deficitsReportablesAt(list, "2025")).toBe(600_000);
    expect(deficitsReportablesAt(list, "2024")).toBe(1_000_000);
  });

  it("remet le report à zéro quand les bénéfices ont tout absorbé", () => {
    const list = [D(2023, -500_000), D(2024, 900_000)];
    expect(deficitsReportablesAt(list, "2025")).toBe(0);
  });

  it("n'utilise jamais un exercice postérieur ou égal à la cible", () => {
    const list = [D(2026, -3_000_000), D(2027, -4_000_000)];
    expect(deficitsReportablesAt(list, "2026")).toBe(0);
  });

  it("retombe sur `base` pour les déclarations antérieures à la P46", () => {
    const list: DeclarationFiscale[] = [{ taxCode: "IS", periodLabel: "Exercice 2025", base: 0 }];
    expect(deficitsReportablesAt(list, "2026")).toBe(0);
  });

  it("ignore un libellé de période illisible au lieu de deviner", () => {
    const list: DeclarationFiscale[] = [{ taxCode: "IS", periodLabel: "TVA janvier", resultatFiscal: -9_999_999 }];
    expect(deficitsReportablesAt(list, "2026")).toBe(0);
  });

  it("classe les exercices dans l'ordre chronologique, pas dans l'ordre du tableau", () => {
    const list = [D(2025, -200_000), D(2023, -1_000_000), D(2024, 400_000)];
    expect(deficitsReportablesAt(list, "2026")).toBe(800_000);
  });
});

describe("computeIsFiscal — imputation du déficit", () => {
  it("réduit la base sans jamais descendre sous zéro", () => {
    const is = computeIsFiscal(2_520_000, base(30_000_000, 2_520_000), IS_PARAMS_DEFAUT, EMPTY_ADJUSTMENTS, {
      deficitsReportables: 2_000_000,
    });
    expect(is.deficitImpute).toBe(2_000_000);
    expect(is.resultatFiscalAvantArrondi).toBe(520_000);
    expect(is.resultatFiscalArrondi).toBe(520_000);
    expect(is.impotCalcule).toBe(140_400);
    expect(is.deficitRestant).toBe(0);
  });

  it("ne consomme le déficit que sur un bénéfice : une perte le laisse intact", () => {
    const is = computeIsFiscal(-479_805, base(20_190_000, -479_805), IS_PARAMS_DEFAUT, EMPTY_ADJUSTMENTS, {
      deficitsReportables: 700_000,
    });
    expect(is.deficitImpute).toBe(0);
    expect(is.deficitRestant).toBe(700_000);
    // Le minimum de perception reste dû : un déficit n'efface pas l'impôt minimum.
    expect(is.impotDu).toBe(201_900);
  });

  it("conserve le surplus quand le déficit dépasse le bénéfice", () => {
    const is = computeIsFiscal(300_000, base(5_000_000, 300_000), IS_PARAMS_DEFAUT, EMPTY_ADJUSTMENTS, {
      deficitsReportables: 1_000_000,
    });
    expect(is.deficitImpute).toBe(300_000);
    expect(is.deficitRestant).toBe(700_000);
    expect(is.resultatFiscalArrondi).toBe(0);
    expect(is.impotCalcule).toBe(0);
  });

  it("impute le déficit après les retraitements, jamais avant", () => {
    const is = computeIsFiscal(-479_805, base(20_190_000, -479_805), IS_PARAMS_DEFAUT, { reintegrations: 3_000_000, deductions: 0 }, {
      deficitsReportables: 2_000_000,
    });
    // −479 805 + 3 000 000 = 2 520 195 → déficit imputé 2 000 000 → 520 195.
    expect(is.deficitImpute).toBe(2_000_000);
    expect(is.resultatFiscalAvantArrondi).toBe(520_195);
  });

  it("vaut zéro par défaut : les dossiers sans déficit ne changent pas", () => {
    const is = computeIsFiscal(879_805, base(12_000_000, 879_805));
    expect(is.deficitsReportables).toBe(0);
    expect(is.deficitImpute).toBe(0);
    expect(is.impotCalcule).toBe(237_330);
  });
});

describe("la liasse porte le déficit", () => {
  const DEMO = [
    { code: "101", label: "Capital", debit: 0, credit: 20_000_000 },
    { code: "401", label: "Fournisseurs", debit: 0, credit: 6_999_805 },
    { code: "441", label: "État, IS", debit: 520_000, credit: 0 },
    { code: "521", label: "Banque", debit: 26_000_000, credit: 0 },
    { code: "601", label: "Achats", debit: 20_669_805, credit: 0 },
    { code: "701", label: "Ventes", debit: 0, credit: 20_190_000 },
  ];

  it("expose le déficit imputé et le déficit restant", () => {
    const liq = buildLiasseLiquidation(DEMO, { deficitsReportables: 3_000_000, adjustments: { reintegrations: 3_479_805, deductions: 0 } });
    // Résultat 3 000 000, déficit 3 000 000 → base nulle, IS 0, minimum dû.
    expect(liq.deficitImpute).toBe(3_000_000);
    expect(liq.resultatFiscal).toBe(0);
    expect(liq.impotDu).toBe(201_900);
    expect(liq.lines.find((l) => l.ref === "D52")?.amount).toBe(3_000_000);
    expect(liq.lines.find((l) => l.ref === "D53")?.amount).toBe(0);
  });

  it("laisse le déficit intact sur un exercice déficitaire", () => {
    const liq = buildLiasseLiquidation(DEMO, { deficitsReportables: 700_000 });
    expect(liq.deficitImpute).toBe(0);
    expect(liq.deficitRestant).toBe(700_000);
    expect(liq.lines.find((l) => l.ref === "D53")?.amount).toBe(700_000);
  });
});

describe("déclaration IS — le déficit survit d'un exercice à l'autre", () => {
  it("stocke le résultat signé et ne perd pas le déficit", async () => {
    seedDatabase();
    const companyId = getDB().companies[0].id;
    const year = new Date().getFullYear();

    const r = generateIsDeclaration(companyId, String(year));
    expect(r.ok).toBe(true);
    await sleep();
    const decl = getDB().taxDeclarations.filter((d) => d.taxCode === "IS").at(-1)!;
    // Le dossier de démonstration est déficitaire : −479 805 → arrondi −479 000.
    expect(decl.resultatFiscal).toBe(-479_000);
    expect(decl.base).toBe(0);
    // Aucun déficit antérieur : celui de l'exercice vit dans `resultatFiscal`.
    expect(decl.deficitsReportables).toBe(0);

    // P55 — une déclaration porte sur SON exercice : sans écriture sur N+1, elle
    // est refusée (elle reprenait auparavant le grand livre de N). On ouvre donc
    // N+1 et on y saisit une vente de 3 000 000 pour tester le vrai chaînage.
    const vide = generateIsDeclaration(companyId, String(year + 1));
    expect(vide.ok).toBe(false);
    expect(vide.error).toContain("Aucune écriture");

    ensureFiscalYear(companyId, year + 1);
    await sleep();
    const db = getDB();
    const fy = db.fiscalYears.filter((f) => f.companyId === companyId && f.startDate.startsWith(String(year + 1))).at(-1)!;
    const period = db.periods.find((p) => p.fiscalYearId === fy.id)!;
    const journal = db.journals.find((j) => j.companyId === companyId)!;
    mutate((s) => {
      s.entries.push({
        id: "e-vente-n1", companyId, fiscalYearId: fy.id, periodId: period.id, journalId: journal.id,
        number: `VTE-${year + 1}`, date: `${year + 1}-01-20`, label: "Vente N+1", reference: "FAC-N1",
        status: "validated", createdAt: `${year + 1}-01-20T00:00:00Z`, updatedAt: `${year + 1}-01-20T00:00:00Z`,
        lines: [
          { id: "l1", accountId: "521", label: "Banque", debit: 3_000_000, credit: 0, taxCode: null, thirdPartyId: null, analytic: null },
          { id: "l2", accountId: "706", label: "Prestations", debit: 0, credit: 3_000_000, taxCode: null, thirdPartyId: null, analytic: null },
        ],
      } as never);
    });
    await sleep();

    const r2 = generateIsDeclaration(companyId, String(year + 1));
    expect(r2.ok).toBe(true);
    await sleep();
    const decl2 = getDB().taxDeclarations.filter((d) => d.taxCode === "IS").at(-1)!;
    expect(decl2.periodLabel).toBe(`Exercice ${year + 1}`);
    // Le déficit 2026 (479 000) est relu et imputé sur le bénéfice de N+1 :
    // 3 000 000 − 479 000 = 2 521 000 de résultat fiscal, IS 27 % = 680 670.
    expect(decl2.deficitImpute).toBe(479_000);
    expect(decl2.resultatFiscal).toBe(2_521_000);
    expect(decl2.deficitsReportables).toBe(0);
    // Et le crédit constaté sur N (318 100 d'acomptes excédentaires) s'impute :
    // 680 670 − 318 100 = 362 570 de reste à payer.
    expect(decl2.amount).toBe(362_570);
  });
});
