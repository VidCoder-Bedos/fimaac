/**
 * P51 — la vue cabinet, et une seule fonction de contrôle par dossier.
 *
 * La P50 calculait les contrôles fiscaux dans l'écran. Une vue cabinet aurait
 * fini par en recalculer une seconde version. `fiscalChecksPourDossier` est
 * désormais l'unique entrée, et « pas encore déclaré » n'est plus un « écart ».
 */
import { describe, expect, it, beforeEach } from "vitest";
import { seedDatabase } from "../seed";
import { getDB, resetDB, mutate } from "../store";
import { fiscalChecksPourDossier, runCabinetFiscalChecks } from "../fiscalCoherence";
import { generateTvaDeclaration, generateIsDeclaration } from "../actions";

const sleep = (ms = 120) => new Promise((r) => setTimeout(r, ms));
const YEAR = new Date().getFullYear();

function dossierDe(companyIndex = 0) {
  const db = getDB();
  const c = db.companies[companyIndex];
  return {
    company: { id: c.id, name: c.tradeName || c.name, tvaPeriodicity: c.tvaPeriodicity },
    entries: db.entries.filter((e) => e.companyId === c.id),
    accounts: db.accounts,
    declarations: db.taxDeclarations.filter((d) => d.companyId === c.id),
    taxAdjustments: db.taxAdjustments.filter((a) => a.companyId === c.id),
    tvaRate: db.taxRules.find((r) => r.code === "TVA")?.rate ?? 18,
    exercise: String(YEAR),
  };
}

describe("fiscalChecksPourDossier — un dossier, une vérité", () => {
  beforeEach(() => {
    resetDB();
    seedDatabase();
  });

  it("ne traite pas l'absence de déclaration comme un écart", () => {
    const summary = fiscalChecksPourDossier({ ...dossierDe(), declarations: [] });
    const somme = summary.checks.find((c) => c.id === "tva-somme")!;
    const manquant = summary.checks.find((c) => c.id === "tva-manquant")!;
    expect(somme.status).toBe("info");
    expect(somme.detail).toContain("n'est pas un écart");
    expect(manquant.status).toBe("info");
    expect(summary.criticals).toBe(0);
  });

  it("signale la déclaration d'exemple du seed, qui ne correspond pas au grand livre", () => {
    // Le seed contient une déclaration TVA de démonstration (90 000 FCFA) qui ne
    // correspond à aucun mois du grand livre : le contrôle doit le dire.
    const summary = fiscalChecksPourDossier(dossierDe());
    const somme = summary.checks.find((c) => c.id === "tva-somme")!;
    expect(somme.status).toBe("critical");
    expect(somme.actual).toBe(90_000);
    expect(somme.expected).toBe(2_473_332);
  });

  it("reste cohérent quand l'exercice est entièrement déclaré", async () => {
    const cid = getDB().companies[0].id;
    // La déclaration d'exemple du seed est retirée : elle porte sur le mois courant.
    mutate((s) => { s.taxDeclarations = s.taxDeclarations.filter((d) => d.taxCode !== "TVA"); });
    await sleep(80);
    for (let m = 0; m < 12; m++) {
      generateTvaDeclaration(cid, { year: YEAR, month: m });
      await sleep(40);
    }
    generateIsDeclaration(cid, String(YEAR));
    await sleep(150);

    const summary = fiscalChecksPourDossier(dossierDe());
    const somme = summary.checks.find((c) => c.id === "tva-somme")!;
    expect(somme.status).toBe("ok");
    expect(somme.expected).toBe(2_473_332);
    expect(somme.actual).toBe(2_473_332);
    expect(summary.criticals).toBe(0);
    // Le rapprochement avec la liasse est bien effectué (la balance existe).
    expect(summary.checks.some((c) => c.id === "is-liasse-impot")).toBe(true);
    const liasse = summary.checks.find((c) => c.id === "is-liasse-impot")!;
    expect(liasse.status).toBe("ok");
  });

  it("détecte un doublon de période introduit par un changement de périodicité", async () => {
    const cid = getDB().companies[0].id;
    generateTvaDeclaration(cid, { year: YEAR, month: 0 });
    await sleep(80);
    mutate((s) => {
      const c = s.companies.find((x) => x.id === cid)!;
      c.tvaPeriodicity = "trimestrielle";
    });
    await sleep(80);
    generateTvaDeclaration(cid, { year: YEAR, quarter: 1 });
    await sleep(80);

    const summary = fiscalChecksPourDossier(dossierDe());
    const doublon = summary.checks.find((c) => c.id === "tva-doublon")!;
    expect(doublon.status).toBe("critical");
    expect(doublon.detail).toContain("janvier");
    expect(summary.status).toBe("critical");
  });

  it("dit qu'il n'y a rien à rapprocher quand l'IS n'est pas déclaré", () => {
    const summary = fiscalChecksPourDossier(dossierDe());
    expect(summary.checks.some((c) => c.id === "is-liasse-base")).toBe(false);
    const info = summary.checks.find((c) => c.id === "is-liasse")!;
    expect(info.status).toBe("info");
    expect(info.detail).toContain("ne peut pas être rapprochée");
    expect(info.detail).toContain("201900");
  });
});

describe("runCabinetFiscalChecks — plusieurs dossiers, un classement", () => {
  beforeEach(() => {
    resetDB();
    seedDatabase();
  });

  it("rend une ligne par dossier, les plus graves d'abord", async () => {
    const seconde = { ...getDB().companies[0], id: "c-second", name: "Second Dossier SARL", tradeName: undefined };
    mutate((s) => {
      s.companies.push(seconde);
      // Un doublon de TVA sur le second dossier seulement.
      s.taxDeclarations.push(
        { id: "d1", companyId: "c-second", taxCode: "TVA", periodLabel: `janvier ${YEAR}`, base: 0, amount: 0, breakdown: [], status: "ready", dueDate: `${YEAR}-02-15`, createdAt: `${YEAR}-01-01T00:00:00Z` },
        { id: "d2", companyId: "c-second", taxCode: "TVA", periodLabel: `T1 ${YEAR}`, base: 0, amount: 0, breakdown: [], status: "ready", dueDate: `${YEAR}-04-15`, createdAt: `${YEAR}-01-01T00:00:00Z` },
      );
    });
    await sleep(150);

    const companies = getDB().companies;
    const list = runCabinetFiscalChecks(companies.map((_, i) => dossierDe(i)));
    expect(list).toHaveLength(companies.length);
    expect(list.map((d) => d.companyId)).toContain("c-second");
    // Le classement met les dossiers graves d'abord ; c-second porte un doublon.
    expect(list[0].summary.status).toBe("critical");
    const second = list.find((d) => d.companyId === "c-second")!;
    expect(second.points.some((p) => p.id === "tva-doublon")).toBe(true);
    // Les statuts sont ordonnés du plus grave au plus sain.
    const rang = list.map((d) => d.summary.status);
    expect(rang[0]).toBe("critical");
    expect(rang).toEqual([...rang].sort((a, b) => ({ critical: 0, warning: 1, info: 2, ok: 3 } as Record<string, number>)[a] - ({ critical: 0, warning: 1, info: 2, ok: 3 } as Record<string, number>)[b]));
  });

  it("ne plante pas sur un dossier sans aucune écriture", () => {
    mutate((s) => { s.companies.push({ ...s.companies[0], id: "c-vide", name: "Dossier Vide" }); });
    const list = runCabinetFiscalChecks([dossierDe(0), {
      company: { id: "c-vide", name: "Dossier Vide" },
      entries: [], accounts: getDB().accounts, declarations: [], taxAdjustments: [],
      tvaRate: 18, exercise: String(YEAR),
    }]);
    const vide = list.find((d) => d.companyId === "c-vide")!;
    expect(vide.summary.criticals).toBe(0);
    expect(vide.points).toHaveLength(0);
    // La liasse d'un dossier vide ne produit aucun rapprochement inventé.
    expect(vide.summary.checks.some((c) => c.id === "is-liasse-impot")).toBe(false);
    expect(vide.summary.checks.some((c) => c.id === "is-liasse")).toBe(false);
  });
});
