/**
 * P65 — Clore un exercice, ce n'est pas clore douze périodes.
 *
 * `FiscalYear.status` existait, `resolveAccountingDate` savait refuser une date
 * d'exercice clos (P9) — et rien ne mettait cet état. Douze périodes closes ne
 * valent pas un exercice clos : la clôture d'exercice se prononce sur un dossier
 * (périodes closes, zéro brouillon) et dit ce qu'elle ne peut pas rapprocher.
 */
import { describe, expect, it } from "vitest";
import { seedDatabase } from "../seed";
import { getDB, resetDB } from "../store";
import { addEntry, closeFiscalYear, closePeriod, reopenFiscalYear, reopenPeriod } from "../actions";
import { controlerClotureExercice } from "../clotureExercice";
import { resolveAccountingDate } from "../periods";

const sleep = (ms = 150) => new Promise((r) => setTimeout(r, ms));

function dossier() {
  resetDB();
  seedDatabase();
  const db = getDB();
  const company = db.companies[0];
  const fy = db.fiscalYears.find((f) => f.companyId === company.id && f.startDate.startsWith("2026"))!;
  const periods = db.periods.filter((p) => p.companyId === company.id && p.fiscalYearId === fy.id);
  return { company, fy, periods };
}

/** Clôt toutes les périodes de l'exercice. */
async function toutClore(periods: { id: string }[]) {
  for (const p of periods) {
    expect(closePeriod(p.id).ok).toBe(true);
    await sleep(60);
  }
}

describe("P65 — contrôle pur de la clôture d'exercice", () => {
  it("refuse un exercice dont des périodes sont encore ouvertes, et les nomme", () => {
    const { fy } = dossier();
    const db = getDB();
    const c = controlerClotureExercice({ exercice: fy, periodes: db.periods, entries: db.entries, declarations: db.taxDeclarations });
    expect(c.ok).toBe(false);
    expect(c.periodesOuvertes).toHaveLength(12);
    expect(c.blocages[0]).toContain("12 période(s) encore ouverte(s)");
    expect(c.blocages[0]).toContain("janvier 2026");
    expect(c.blocages[0]).toContain("et 8 autre(s)");
  });

  it("compte et nomme les brouillons dans les bornes de l'exercice", () => {
    const { fy } = dossier();
    const db = getDB();
    const c = controlerClotureExercice({
      exercice: fy,
      periodes: db.periods.map((p) => ({ ...p, status: "closed" as const })),
      entries: [...db.entries, { companyId: fy.companyId, number: "OD-9999", date: "2026-06-03", status: "draft" }],
      declarations: db.taxDeclarations,
    });
    expect(c.ok).toBe(false);
    expect(c.brouillons).toEqual(["OD-9999 (draft)"]);
    expect(c.blocages.join(" ")).toContain("1 écriture(s) non validée(s)");
  });

  it("bloque un exercice sans aucune période", () => {
    const { fy } = dossier();
    const c = controlerClotureExercice({ exercice: fy, periodes: [], entries: [], declarations: [] });
    expect(c.ok).toBe(false);
    expect(c.blocages[0]).toContain("Aucune période n'est définie");
  });

  it("avertit sans bloquer quand rien ne pourra être rapproché", () => {
    const { fy } = dossier();
    const db = getDB();
    const c = controlerClotureExercice({
      exercice: fy,
      periodes: db.periods.map((p) => ({ ...p, status: "closed" as const })),
      entries: [],
      declarations: [],
    });
    expect(c.ok).toBe(true);
    expect(c.avertissements.join(" ")).toContain("Aucune déclaration IS");
    expect(c.avertissements.join(" ")).toContain("liasse de cet exercice sera vide");
  });
});

describe("P65 — le geste de clôture d'exercice", () => {
  it("refuse sur la démonstration : les douze périodes sont ouvertes", () => {
    const { fy } = dossier();
    const r = closeFiscalYear(fy.id);
    expect(r.ok).toBe(false);
    expect(r.error).toContain("12 période(s) encore ouverte(s)");
    expect(getDB().fiscalYears.find((f) => f.id === fy.id)!.status).toBe("open");
  });

  it("clôt un exercice aux périodes closes, en le traçant, avec son avertissement", async () => {
    const { fy, periods } = dossier();
    await toutClore(periods);
    const r = closeFiscalYear(fy.id);
    expect(r.ok).toBe(true);
    expect(r.avertissements!.join(" ")).toContain("Aucune déclaration IS");
    await sleep();
    expect(getDB().fiscalYears.find((f) => f.id === fy.id)!.status).toBe("closed");
    const trace = getDB().auditLogs[0];
    expect(trace.action).toBe("CLOSE_FISCAL_YEAR");
    expect(trace.after).toContain("clos");
    expect(trace.after).toContain("écriture(s) validée(s)");
  });

  it("un exercice clos refuse toute date, y compris par la saisie directe", async () => {
    const { fy, periods, company } = dossier();
    await toutClore(periods);
    expect(closeFiscalYear(fy.id).ok).toBe(true);
    await sleep();

    const db = getDB();
    const placement = resolveAccountingDate("2026-07-15", db.fiscalYears, db.periods, { companyId: company.id });
    expect(placement.ok).toBe(false);
    expect(placement.message).toContain("clos");

    const journalId = db.journals.find((j) => j.companyId === company.id)!.id;
    const avant = db.entries.length;
    const id = addEntry(company.id, {
      date: "2026-07-15",
      journalId,
      reference: "APRES-CLOTURE",
      label: "Écriture après clôture",
      status: "draft",
      lines: [
        { accountId: "6021", label: "Achat", debit: 1_000, credit: 0 },
        { accountId: "4011", label: "Fournisseur", debit: 0, credit: 1_000 },
      ],
    });
    // `addEntry` refuse en rendant un identifiant vide et en notifiant : rien n'est créé.
    expect(id).toBe("");
    await sleep();
    expect(getDB().entries.length).toBe(avant);
    expect(getDB().notifications[0].body).toContain("clos");
  });

  it("re-clôturer ne fait rien et le dit", async () => {
    const { fy, periods } = dossier();
    await toutClore(periods);
    expect(closeFiscalYear(fy.id).ok).toBe(true);
    await sleep();
    expect(closeFiscalYear(fy.id)).toEqual({ ok: false, error: `L'exercice ${fy.label} est déjà clos.` });
  });

  it("rouvrir rend l'exercice saisissable après réouverture des seules périodes utiles", async () => {
    const { fy, periods, company } = dossier();
    await toutClore(periods);
    expect(closeFiscalYear(fy.id).ok).toBe(true);
    await sleep();

    expect(reopenFiscalYear(fy.id).ok).toBe(true);
    await sleep();
    expect(getDB().fiscalYears.find((f) => f.id === fy.id)!.status).toBe("open");
    expect(getDB().auditLogs[0].action).toBe("REOPEN_FISCAL_YEAR");
    expect(getDB().auditLogs[0].after).toContain("conservent leur statut");

    // Les périodes n'ont pas bougé : l'exercice rouvert ne déverrouille pas douze mois.
    const db = getDB();
    expect(db.periods.filter((p) => p.fiscalYearId === fy.id && p.status === "closed")).toHaveLength(12);
    const placementFerme = resolveAccountingDate("2026-07-15", db.fiscalYears, db.periods, { companyId: company.id });
    expect(placementFerme.ok).toBe(false);
    expect(placementFerme.message).toContain("clôturée");

    // On rouvre le seul mois à corriger : la saisie redevient possible.
    const juillet = db.periods.find((p) => p.fiscalYearId === fy.id && p.month === 7)!;
    reopenPeriod(juillet.id);
    await sleep();
    const db2 = getDB();
    const placementOuvert = resolveAccountingDate("2026-07-15", db2.fiscalYears, db2.periods, { companyId: company.id });
    expect(placementOuvert.ok).toBe(true);
  });

  it("rouvrir un exercice ouvert est refusé", () => {
    const { fy } = dossier();
    const r = reopenFiscalYear(fy.id);
    expect(r.ok).toBe(false);
    expect(r.error).toContain("n'est pas clos");
  });
});
