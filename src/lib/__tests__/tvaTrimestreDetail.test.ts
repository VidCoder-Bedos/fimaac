/**
 * P54 — une déclaration TVA trimestrielle dit ses trois mois.
 *
 * La P48 a fait du trimestre une périodicité réelle, mais la déclaration
 * produite restait un agrégat : un seul chiffre d'affaires, une seule TVA, et
 * aucune trace des trois mois qui la composent. Devant l'administration comme
 * devant le client, « T1 = 605 700 » ne s'explique pas ; « janvier 268 200 +
 * février 165 500 + mars 172 000 » s'explique.
 */
import { describe, expect, it, beforeEach } from "vitest";
import { seedDatabase } from "../seed";
import { getDB, resetDB, mutate } from "../store";
import { generateTvaDeclaration, setCompanyTvaPeriodicite } from "../actions";

const sleep = (ms = 80) => new Promise((r) => setTimeout(r, ms));
const cid = () => getDB().companies[0].id;
const YEAR = new Date().getFullYear();
const lastTva = () => getDB().taxDeclarations.filter((d) => d.taxCode === "TVA").at(-1)!;
const ligne = (label: string) => lastTva().breakdown.find((b) => b.label === label);

/** Ajoute un achat de 10 000 000 HT (TVA déductible 1 800 000) sur un mois donné. */
async function achatExceptionnel(mois: number) {
  const db = getDB();
  const fy = db.fiscalYears.find((f) => f.companyId === cid())!;
  const period = db.periods.find((p) => p.fiscalYearId === fy.id)!;
  mutate((s) => {
    s.entries.push({
      id: `e-achat-${mois}`, companyId: cid(), fiscalYearId: fy.id, periodId: period.id,
      journalId: db.journals.find((j) => j.companyId === cid())!.id, number: `ACH-${mois}`,
      date: `${YEAR}-${String(mois + 1).padStart(2, "0")}-15`, label: "Achat exceptionnel",
      reference: "ACH-EXC", status: "validated", createdAt: `${YEAR}-01-01T00:00:00Z`, updatedAt: `${YEAR}-01-01T00:00:00Z`,
      lines: [
        { id: "l1", accountId: "6021", label: "Achats", debit: 10_000_000, credit: 0, taxCode: null, thirdPartyId: null, analytic: null },
        { id: "l2", accountId: "4452", label: "TVA déductible", debit: 1_800_000, credit: 0, taxCode: null, thirdPartyId: null, analytic: null },
        { id: "l3", accountId: "4011", label: "Fournisseur", debit: 0, credit: 11_800_000, taxCode: null, thirdPartyId: null, analytic: null },
      ],
    } as never);
  });
  await sleep(80);
}

describe("déclaration TVA trimestrielle — le détail des trois mois (P54)", () => {
  beforeEach(async () => {
    resetDB();
    seedDatabase();
    setCompanyTvaPeriodicite(cid(), "trimestrielle");
    // La périodicité est persistée par `mutate` : on attend qu'elle soit relue
    // avant de générer, sinon la déclaration sort en mensuel.
    await sleep();
    expect(getDB().companies[0].tvaPeriodicity).toBe("trimestrielle");
  });

  it("nomme chaque mois du trimestre, en base et en TVA nette", async () => {
    generateTvaDeclaration(cid(), { year: YEAR, quarter: 1 });
    await sleep();

    const d = lastTva();
    expect(d.periodLabel).toBe(`T1 ${YEAR}`);
    // Trois mois × deux lignes, nommés, jamais « mois 1 ».
    for (const mois of ["janvier", "février", "mars"]) {
      expect(ligne(`Base HT — ${mois} ${YEAR}`)).toBeTruthy();
      expect(ligne(`TVA nette — ${mois} ${YEAR}`)).toBeTruthy();
    }
    // Aucun mois du trimestre suivant ne s'invite.
    expect(d.breakdown.some((b) => b.label.includes("avril"))).toBe(false);
    expect(d.breakdown.filter((b) => b.label.startsWith("Base HT —"))).toHaveLength(3);
  });

  it("le contrôle « somme des mois = trimestre » tombe juste", async () => {
    generateTvaDeclaration(cid(), { year: YEAR, quarter: 1 });
    await sleep();

    const controle = lastTva().breakdown.find((b) => b.label.startsWith("Contrôle trimestre"))!;
    expect(controle).toBeTruthy();
    expect(controle.amount).toBe(0);

    const bases = lastTva().breakdown.filter((b) => b.label.startsWith("Base HT —")).reduce((s, b) => s + b.amount, 0);
    const nets = lastTva().breakdown.filter((b) => b.label.startsWith("TVA nette —")).reduce((s, b) => s + b.amount, 0);
    // Le CA du trimestre est bien la somme des CA mensuels (janvier + février + mars).
    expect(bases).toBe(2_290_000 + 1_430_000 + 1_510_000);
    expect(bases).toBe(lastTva().base);
    // Et la TVA nette du trimestre est la somme des nets mensuels.
    const netTrimestre = ligne("TVA nette")!.amount;
    expect(nets).toBe(netTrimestre);
  });

  it("porte le CA de chaque mois, mois par mois, sans agrégat caché", async () => {
    generateTvaDeclaration(cid(), { year: YEAR, quarter: 1 });
    await sleep();
    expect(ligne(`Base HT — janvier ${YEAR}`)!.amount).toBe(2_290_000);
    expect(ligne(`Base HT — février ${YEAR}`)!.amount).toBe(1_430_000);
    expect(ligne(`Base HT — mars ${YEAR}`)!.amount).toBe(1_510_000);
    // 18 % : la TVA nette mensuelle suit le CA du mois.
    // TVA nette = collectée 18 % − déductible réel du mois (jamais un taux appliqué au CA).
    const net = (m: string) => ligne(`TVA nette — ${m} ${YEAR}`)!.amount;
    expect(net("janvier")).toBe(274_686);
    expect(net("janvier") + net("février") + net("mars")).toBe(ligne("TVA nette")!.amount);
  });

  it("les quatre trimestres restent égaux à la TVA annuelle, détail compris", async () => {
    let total = 0;
    for (const q of [1, 2, 3, 4] as const) {
      generateTvaDeclaration(cid(), { year: YEAR, quarter: q });
      await sleep();
      total += lastTva().amount;
    }
    expect(total).toBe(2_473_332);
  });

  it("un mois créditeur est nommé, et le contrôle reste à zéro", async () => {
    await achatExceptionnel(2); // mars : 1 800 000 de TVA déductible
    generateTvaDeclaration(cid(), { year: YEAR, quarter: 1 });
    await sleep();

    const d = lastTva();
    const mars = d.breakdown.find((b) => b.label === `TVA nette — mars ${YEAR}`)!;
    // Mars devient créditeur : la ligne est négative (1 800 000 de TVA déductible
    // en plus), et le trimestre entier passe en crédit.
    expect(mars.amount).toBeLessThan(-1_500_000);
    expect(d.breakdown.find((b) => b.label === `TVA nette — janvier ${YEAR}`)!.amount).toBe(274_686);
    expect(d.breakdown.find((b) => b.label.startsWith("Contrôle trimestre"))!.amount).toBe(0);
    // Le trimestre est créditeur : rien à reverser, un crédit à reporter.
    expect(d.amount).toBe(0);
    expect(ligne("Crédit de TVA à reporter")!.amount).toBeGreaterThan(0);
    expect(d.breakdown.some((b) => b.label.startsWith("Aucune écriture"))).toBe(false);
  });

  it("une déclaration mensuelle ne gagne pas de détail de mois", async () => {
    setCompanyTvaPeriodicite(cid(), "mensuelle");
    await sleep();
    generateTvaDeclaration(cid(), { year: YEAR, month: 0 });
    await sleep();

    const d = lastTva();
    expect(d.periodLabel).toBe(`janvier ${YEAR}`);
    expect(d.breakdown.some((b) => b.label.startsWith("Base HT —"))).toBe(false);
    expect(d.breakdown.some((b) => b.label.startsWith("Contrôle trimestre"))).toBe(false);
    expect(d.base).toBe(2_290_000);
  });
});
