/**
 * P56 — l'exercice par défaut est celui du dossier, pas celui du calendrier.
 *
 * Les écrans de contrôle prenaient `new Date().getFullYear()` : un dossier dont
 * l'exercice ouvert est 2025 (2026 pas encore ouvert) voyait ses contrôles
 * fiscaux, sa liasse et son IS calculés sur un exercice vide. Et la vue cabinet
 * contrôlait tous les dossiers sur la même année civile, sans le dire.
 */
import { describe, expect, it, beforeEach } from "vitest";
import { exerciceOuvert } from "../periods";
import type { FiscalYear } from "../types";
import { seedDatabase } from "../seed";
import { getDB, resetDB } from "../store";
import { fiscalChecksPourDossier, runCabinetFiscalChecks } from "../fiscalCoherence";

const YEAR = new Date().getFullYear();
const fy = (companyId: string, year: number, status: FiscalYear["status"] = "open"): FiscalYear => ({
  id: `fy-${companyId}-${year}`, companyId, label: `Exercice ${year}`,
  startDate: `${year}-01-01`, endDate: `${year}-12-31`, status,
});

describe("exerciceOuvert — l'exercice que le dossier tient vraiment (P56)", () => {
  it("choisit l'exercice ouvert qui contient la date du jour", () => {
    const liste = [fy("c1", YEAR - 1), fy("c1", YEAR), fy("c1", YEAR + 1)];
    expect(exerciceOuvert(liste, "c1", new Date(`${YEAR}-06-15T00:00:00Z`))).toBe(String(YEAR));
  });

  it("retombe sur le plus récent des exercices ouverts quand aucun ne contient le jour", () => {
    const liste = [fy("c1", YEAR - 2), fy("c1", YEAR - 1)];
    expect(exerciceOuvert(liste, "c1", new Date(`${YEAR}-06-15T00:00:00Z`))).toBe(String(YEAR - 1));
  });

  it("ignore les exercices clos", () => {
    const liste = [fy("c1", YEAR, "closed"), fy("c1", YEAR - 1, "open")];
    expect(exerciceOuvert(liste, "c1", new Date(`${YEAR}-06-15T00:00:00Z`))).toBe(String(YEAR - 1));
  });

  it("ne prend jamais l'exercice d'un autre dossier", () => {
    const liste = [fy("c2", YEAR + 3), fy("c1", YEAR - 1)];
    expect(exerciceOuvert(liste, "c1", new Date(`${YEAR}-06-15T00:00:00Z`))).toBe(String(YEAR - 1));
  });

  it("retombe sur l'année du jour quand le dossier n'a aucun exercice", () => {
    expect(exerciceOuvert([], "c1", new Date(`${YEAR}-06-15T00:00:00Z`))).toBe(String(YEAR));
  });

  it("le dossier de démonstration tient l'exercice courant", () => {
    resetDB();
    seedDatabase();
    const db = getDB();
    expect(exerciceOuvert(db.fiscalYears, db.companies[0].id)).toBe(String(YEAR));
  });
});

describe("contrôler un dossier sur l'exercice qui n'est pas le sien ne donne pas la même chose (P56)", () => {
  beforeEach(() => {
    resetDB();
    seedDatabase();
  });

  it("la déclaration de démonstration est critique sur son exercice, absente sur le précédent", () => {
    const db = getDB();
    const c = db.companies[0];
    const dossier = (exercise: string) => ({
      company: { id: c.id, name: c.tradeName || c.name, tvaPeriodicity: c.tvaPeriodicity },
      entries: db.entries.filter((e) => e.companyId === c.id),
      accounts: db.accounts,
      declarations: db.taxDeclarations.filter((d) => d.companyId === c.id),
      taxAdjustments: db.taxAdjustments.filter((a) => a.companyId === c.id),
      tvaRate: db.taxRules.find((r) => r.code === "TVA")?.rate ?? 18,
      exercise,
    });

    const surExerciceCourant = fiscalChecksPourDossier(dossier(String(YEAR)));
    const tva = surExerciceCourant.checks.find((x) => x.id === "tva-somme")!;
    expect(tva.status).toBe("critical");
    expect(tva.actual).toBe(90_000);

    // Sur l'exercice précédent, aucune déclaration : information, pas écart.
    const surPrecedent = fiscalChecksPourDossier(dossier(String(YEAR - 1)));
    expect(surPrecedent.checks.find((x) => x.id === "tva-somme")!.status).toBe("info");
    expect(surPrecedent.criticals).toBe(0);
  });

  it("la vue cabinet porte l'exercice de chaque dossier, pas une année commune", () => {
    const db = getDB();
    const base = db.companies[0];
    const second = { ...base, id: "c-second", name: "Second Dossier", tradeName: undefined };
    const liste = runCabinetFiscalChecks([
      {
        company: { id: base.id, name: base.name, tvaPeriodicity: base.tvaPeriodicity },
        entries: db.entries.filter((e) => e.companyId === base.id),
        accounts: db.accounts,
        declarations: db.taxDeclarations.filter((d) => d.companyId === base.id),
        taxAdjustments: [], tvaRate: 18, exercise: exerciceOuvert(db.fiscalYears, base.id),
      },
      {
        company: { id: second.id, name: second.name, tvaPeriodicity: second.tvaPeriodicity },
        entries: [], accounts: db.accounts, declarations: [], taxAdjustments: [],
        tvaRate: 18, exercise: exerciceOuvert(db.fiscalYears, second.id),
      },
    ]);
    expect(liste).toHaveLength(2);
    const premier = liste.find((d) => d.companyId === base.id)!;
    const deuxieme = liste.find((d) => d.companyId === second.id)!;
    // Même exercice demandé, contenus différents : chacun est jugé sur SES données.
    expect(premier.summary.checks.length).toBeGreaterThan(0);
    expect(deuxieme.summary.checks.every((c) => c.status !== "critical")).toBe(true);
  });
});
