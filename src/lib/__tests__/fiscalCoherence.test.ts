/**
 * P50 — les déclarations déposées contre les moteurs.
 *
 * Aucun contrôle ne vérifiait qu'une déclaration TVA n'était pas déposée deux
 * fois, qu'un mois porteur d'écritures n'était pas oublié, ou que la déclaration
 * IS disait le même impôt que la liasse. Ces écarts ne faisaient échouer aucun
 * test : ils étaient simplement invisibles.
 */
import { describe, expect, it } from "vitest";
import {
  monthsOfTvaLabel,
  yearOfTvaLabel,
  runFiscalChecks,
  summarizeFiscalChecks,
} from "../fiscalCoherence";
import type { JournalEntry, TaxDeclaration } from "../types";

const YEAR = 2026;

const line = (accountId: string, debit: number, credit: number) => ({
  id: `${accountId}-${debit}-${credit}`,
  accountId,
  label: "ligne",
  debit,
  credit,
  taxCode: null,
  thirdPartyId: null,
  analytic: null,
});

/** Une vente du mois (TVA collectée) + un achat (TVA déductible). */
function entry(id: string, date: string, collectee: number, deductible: number): JournalEntry {
  return {
    id,
    companyId: "c1",
    fiscalYearId: "fy1",
    periodId: "p1",
    journalId: "j-vte",
    number: id,
    date,
    reference: id,
    label: `Écriture ${id}`,
    sourceDocumentId: null,
    authorId: "u1",
    validatorId: null,
    status: "validated",
    lines: [
      line("4431", 0, collectee),
      line("4452", deductible, 0),
      line("701", 0, collectee * 5),
      line("601", deductible * 5, 0),
    ],
    attachmentDocIds: [],
    createdAt: `${date}T00:00:00Z`,
    updatedAt: `${date}T00:00:00Z`,
  };
}

function decl(over: Partial<TaxDeclaration> & { taxCode: string; periodLabel: string }): TaxDeclaration {
  return {
    id: `${over.taxCode}-${over.periodLabel}`,
    companyId: "c1",
    base: 0,
    amount: 0,
    breakdown: [],
    status: "ready",
    dueDate: `${YEAR}-12-31`,
    createdAt: `${YEAR}-01-01T00:00:00Z`,
    ...over,
  } as TaxDeclaration;
}

const find = (list: ReturnType<typeof runFiscalChecks>, id: string) => list.find((c) => c.id === id)!;

describe("lecture des libellés de période", () => {
  it("reconnaît les mois et les trimestres", () => {
    expect(monthsOfTvaLabel("janvier 2026")).toEqual([0]);
    expect(monthsOfTvaLabel("décembre 2026")).toEqual([11]);
    expect(monthsOfTvaLabel("T1 2026")).toEqual([0, 1, 2]);
    expect(monthsOfTvaLabel("T4 2026")).toEqual([9, 10, 11]);
  });

  it("refuse de deviner un libellé illisible", () => {
    expect(monthsOfTvaLabel("TVA janvier")).toBeNull();
    expect(monthsOfTvaLabel("T5 2026")).toBeNull();
  });

  it("extrait l'année", () => {
    expect(yearOfTvaLabel("T2 2027")).toBe(2027);
    expect(yearOfTvaLabel("Exercice 2026")).toBe(2026);
  });
});

describe("TVA — une seule déclaration par mois", () => {
  const base = { year: YEAR, tvaRate: 18 };

  it("signale un mois déclaré deux fois quand la périodicité a changé", () => {
    const checks = runFiscalChecks({
      ...base,
      entries: [entry("e1", `${YEAR}-01-15`, 180_000, 0)],
      declarations: [
        decl({ taxCode: "TVA", periodLabel: `janvier ${YEAR}`, amount: 180_000 }),
        decl({ taxCode: "TVA", periodLabel: `T1 ${YEAR}`, amount: 180_000 }),
      ],
    });
    const doublon = find(checks, "tva-doublon");
    expect(doublon.status).toBe("critical");
    // Seul janvier est déclaré deux fois ; T1 couvre aussi février et mars.
    expect(doublon.actual).toBe(1);
    expect(doublon.detail).toContain("janvier");
    expect(doublon.detail).toContain("T1 2026");
  });

  it("signale un mois porteur d'écritures resté sans déclaration", () => {
    const checks = runFiscalChecks({
      ...base,
      entries: [entry("e1", `${YEAR}-01-15`, 180_000, 0), entry("e2", `${YEAR}-02-15`, 90_000, 0)],
      declarations: [decl({ taxCode: "TVA", periodLabel: `janvier ${YEAR}`, amount: 180_000 })],
    });
    const manquant = find(checks, "tva-manquant");
    expect(manquant.status).toBe("warning");
    expect(manquant.detail).toContain("février");
  });

  it("compare la somme déclarée à la TVA recalculée", () => {
    const entries = [entry("e1", `${YEAR}-01-15`, 180_000, 90_000)];
    const juste = runFiscalChecks({
      ...base,
      entries,
      declarations: [decl({ taxCode: "TVA", periodLabel: `janvier ${YEAR}`, amount: 90_000 })],
    });
    expect(find(juste, "tva-somme").status).toBe("ok");

    const faux = runFiscalChecks({
      ...base,
      entries,
      declarations: [decl({ taxCode: "TVA", periodLabel: `janvier ${YEAR}`, amount: 120_000 })],
    });
    expect(find(faux, "tva-somme").status).toBe("critical");
    expect(find(faux, "tva-somme").diff).toBe(30_000);
  });

  it("ne compte pas la TVA d'un autre exercice", () => {
    const checks = runFiscalChecks({
      ...base,
      entries: [],
      declarations: [
        decl({ taxCode: "TVA", periodLabel: `décembre ${YEAR - 1}`, amount: 500_000 }),
        decl({ taxCode: "TVA", periodLabel: `janvier ${YEAR}`, amount: 0 }),
      ],
    });
    expect(find(checks, "tva-somme").actual).toBe(0);
  });
});

describe("IS — crédit, déficit et liasse", () => {
  it("contrôle la chaîne du crédit d'impôt", () => {
    const declarations = [
      decl({ taxCode: "IS", periodLabel: `Exercice ${YEAR - 1}`, creditReporte: 318_100 }),
      decl({ taxCode: "IS", periodLabel: `Exercice ${YEAR}`, creditAnterieur: 0 }),
    ];
    const checks = runFiscalChecks({ year: YEAR, tvaRate: 18, entries: [], declarations });
    const chaine = find(checks, "is-chaine-credit");
    expect(chaine.status).toBe("critical");
    expect(chaine.expected).toBe(318_100);
    expect(chaine.actual).toBe(0);

    const ok = runFiscalChecks({
      year: YEAR, tvaRate: 18, entries: [],
      declarations: [
        decl({ taxCode: "IS", periodLabel: `Exercice ${YEAR - 1}`, creditReporte: 318_100 }),
        decl({ taxCode: "IS", periodLabel: `Exercice ${YEAR}`, creditAnterieur: 318_100 }),
      ],
    });
    expect(find(ok, "is-chaine-credit").status).toBe("ok");
  });

  it("contrôle le déficit reportable stocké contre le chaînage recalculé", () => {
    const declarations = [
      decl({ taxCode: "IS", periodLabel: `Exercice ${YEAR - 1}`, resultatFiscal: -479_000, deficitsReportables: 479_000 }),
      decl({ taxCode: "IS", periodLabel: `Exercice ${YEAR}`, resultatFiscal: -200_000, deficitsReportables: 479_000 }),
    ];
    const checks = runFiscalChecks({ year: YEAR, tvaRate: 18, entries: [], declarations });
    const deficit = find(checks, "deficit-chaine");
    expect(deficit.expected).toBe(479_000);
    expect(deficit.status).toBe("ok");

    const faux = runFiscalChecks({
      year: YEAR, tvaRate: 18, entries: [],
      declarations: [
        decl({ taxCode: "IS", periodLabel: `Exercice ${YEAR - 1}`, resultatFiscal: -479_000 }),
        decl({ taxCode: "IS", periodLabel: `Exercice ${YEAR}`, deficitsReportables: 900_000 }),
      ],
    });
    expect(find(faux, "deficit-chaine").status).toBe("warning");
    expect(find(faux, "deficit-chaine").diff).toBe(421_000);
  });

  it("rapproche la déclaration IS de la liquidation de la liasse", () => {
    const declaration = decl({
      taxCode: "IS",
      periodLabel: `Exercice ${YEAR}`,
      base: 0,
      breakdown: [{ label: "Impôt dû (le plus élevé des deux)", amount: 201_900, rule: "IS", source: "test" }],
      creditReporte: 318_100,
    });
    const ok = runFiscalChecks({
      year: YEAR, tvaRate: 18, entries: [],
      declarations: [declaration],
      liasseIs: { impotDu: 201_900, resultatFiscal: 0, creditReporte: 318_100 },
    });
    expect(find(ok, "is-liasse-impot").status).toBe("ok");
    expect(find(ok, "is-liasse-credit").status).toBe("ok");
    expect(find(ok, "is-liasse-base").status).toBe("ok");

    const ecart = runFiscalChecks({
      year: YEAR, tvaRate: 18, entries: [],
      declarations: [declaration],
      liasseIs: { impotDu: 250_000, resultatFiscal: 0, creditReporte: 200_000 },
    });
    expect(find(ecart, "is-liasse-impot").status).toBe("critical");
    // diff = déclaration − liasse : l'écart est signé, jamais arrondi à l'absolu.
    expect(find(ecart, "is-liasse-impot").diff).toBe(-48_100);
    expect(find(ecart, "is-liasse-credit").status).toBe("critical");
  });

  it("n'invente pas de rapprochement sans déclaration IS", () => {
    const checks = runFiscalChecks({ year: YEAR, tvaRate: 18, entries: [], declarations: [] });
    expect(find(checks, "is-chaine-credit").detail).toContain("Aucune déclaration IS");
    expect(find(checks, "tva-somme").detail).toContain("Aucune déclaration TVA");
  });
});

describe("synthèse", () => {
  it("résume par gravité, le critique l'emportant", () => {
    const checks = runFiscalChecks({
      year: YEAR, tvaRate: 18, entries: [],
      declarations: [
        decl({ taxCode: "IS", periodLabel: `Exercice ${YEAR - 1}`, creditReporte: 318_100 }),
        decl({ taxCode: "IS", periodLabel: `Exercice ${YEAR}`, creditAnterieur: 0 }),
      ],
    });
    const s = summarizeFiscalChecks(checks);
    expect(s.criticals).toBeGreaterThan(0);
    expect(s.status).toBe("critical");
    expect(s.ok + s.warnings + s.criticals + s.infos).toBe(checks.length);
  });

  it("dit « ok » quand tout concorde", () => {
    const entries = [entry("e1", `${YEAR}-01-15`, 180_000, 0)];
    const checks = runFiscalChecks({
      year: YEAR, tvaRate: 18, entries,
      declarations: [decl({ taxCode: "TVA", periodLabel: `janvier ${YEAR}`, amount: 180_000 })],
    });
    expect(summarizeFiscalChecks(checks).status).not.toBe("critical");
  });
});
