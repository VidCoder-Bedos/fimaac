/**
 * P67 — Le tableau de bord ne comptait pas les bonnes échéances.
 *
 * Il y avait deux calendriers : celui du Centre des obligations (catalogue,
 * reports ouvrés, périodicité TVA) et `taxDeadlines`, trois lignes de seed que
 * l'accueil prenait pour la vérité. « En retard : 0 » à l'accueil, douze au
 * Centre. Ici, un seul calcul — et il se vérifie contre `summarizeObligations`.
 */
import { describe, expect, it } from "vitest";
import { seedDatabase } from "../seed";
import { getDB, resetDB } from "../store";
import {
  JOURS_URGENT,
  SOLDEE,
  calendrierReglementaire,
  fenetreDuCalendrier,
  joursAvant,
} from "../calendrierReglementaire";
import { summarizeObligations } from "../obligations";

function demo() {
  resetDB();
  seedDatabase();
  const db = getDB();
  return { db, companies: db.companies.filter((c) => c.id === "co-demo") };
}

const base = (today: string, horizonMois = 3) => {
  const { db, companies } = demo();
  return calendrierReglementaire({ companies, employees: db.employees, holidays: {}, today, horizonMois });
};

describe("P67 — fenêtre du calendrier", () => {
  it("part du 1er du mois courant pour garder les retards du mois visibles", () => {
    expect(fenetreDuCalendrier("2026-06-15", 3)).toEqual({ from: "2026-06-01", until: "2026-08-31" });
    expect(fenetreDuCalendrier("2026-12-31", 1)).toEqual({ from: "2026-12-01", until: "2026-12-31" });
    expect(fenetreDuCalendrier("pas-une-date", 3).from).toMatch(/^\d{4}-\d{2}-01$/);
  });

  it("compte les jours, négatifs en retard", () => {
    expect(joursAvant("2026-06-20", "2026-06-15")).toBe(5);
    expect(joursAvant("2026-06-10", "2026-06-15")).toBe(-5);
    expect(JOURS_URGENT).toBe(7);
  });
});

describe("P67 — un seul calendrier", () => {
  it("produit les échéances réelles du dossier, TVA de mai due le 15 juin", () => {
    const c = base("2026-06-15");
    const tva = c.instances.find((i) => i.obligationCode.startsWith("TVA") && i.dueDate.startsWith("2026-06"));
    expect(tva).toBeTruthy();
    expect(tva!.dueDate).toBe("2026-06-15");
    expect(c.prochaines.length).toBeGreaterThan(0);
  });

  it("les compteurs sont ceux de summarizeObligations (pas une seconde règle)", () => {
    const c = base("2026-11-28");
    expect(c.enRetard).toBe(c.summary.overdue);
    expect(c.enRetard).toBe(c.instances.filter((i) => i.status === "en_retard").length);
    expect(summarizeObligations(c.instances, { today: "2026-11-28" }).overdue).toBe(c.enRetard);
  });

  it("l'accueil ne peut plus afficher 0 retard là où le Centre en montre", () => {
    const { db } = demo();
    const ancien = db.taxDeadlines.filter((d) => d.companyId === "co-demo" && d.status === "overdue").length;
    const calendrier = base("2026-11-28");
    expect(ancien).toBe(0);
    expect(calendrier.enRetard).toBeGreaterThan(0);
  });

  it("détecte les échéances urgentes (à 5 jours), sans compter les retards", () => {
    const c = base("2026-07-10");
    expect(c.urgents).toBeGreaterThan(0);
    const urgentes = c.prochaines.filter((i) => i.dueDate >= "2026-07-10" && i.dueDate <= "2026-07-17");
    expect(urgentes.length).toBe(c.urgents);
    expect(c.urgents).toBeLessThanOrEqual(c.prochaines.length);
  });

  it("trie les prochaines par date et exclut les échéances soldées", () => {
    const c = base("2026-06-15");
    const dates = c.prochaines.map((i) => i.dueDate);
    expect([...dates].sort()).toEqual(dates);
    expect(c.prochaines.every((i) => !SOLDEE.has(i.status))).toBe(true);
    expect([...SOLDEE]).toEqual(["paye", "depose"]);
  });

  it("suit la périodicité TVA du dossier : 12 échéances mensuelles, 4 trimestrielles", () => {
    const { db } = demo();
    const companies = db.companies.filter((c) => c.id === "co-demo");
    const mensuel = calendrierReglementaire({ companies, employees: db.employees, holidays: {}, today: "2026-06-15", horizonMois: 12 });
    const trimestriel = calendrierReglementaire({ companies: companies.map((c) => ({ ...c, tvaPeriodicity: "trimestrielle" as const })), employees: db.employees, holidays: {}, today: "2026-06-15", horizonMois: 12 });
    // Deux obligations TVA existent (déclaration + état des tiers) : on compte
    // la déclaration, celle dont la périodicité change avec le dossier.
    const compteTva = (x: typeof mensuel) => x.instances.filter((i) => i.obligationCode === "TVA_MENSUELLE").length;
    expect(compteTva(mensuel)).toBe(12);
    expect(compteTva(trimestriel)).toBe(4);
  });

  it("suit les jours fériés déclarés (report au jour ouvré suivant)", () => {
    const { db, companies } = demo();
    // Le 15 août 2026 tombe un samedi : la TVA de juillet est reportée au 17.
    const sansFerie = calendrierReglementaire({ companies, employees: db.employees, holidays: {}, today: "2026-08-01", horizonMois: 2 });
    const avecFerie = calendrierReglementaire({
      companies,
      employees: db.employees,
      holidays: { "2026-08-17": "Férié déclaré (test)" },
      today: "2026-08-01",
      horizonMois: 2,
    });
    const tva = (x: typeof sansFerie) => x.instances.find((i) => i.obligationCode.startsWith("TVA") && i.dueDate.startsWith("2026-08"))!.dueDate;
    expect(tva(sansFerie)).toBe("2026-08-17");
    expect(tva(avecFerie)).toBe("2026-08-18");
  });

  it("sans société, le calendrier est vide — pas une erreur", () => {
    const c = calendrierReglementaire({ companies: [], employees: [], today: "2026-06-15" });
    expect(c.instances).toEqual([]);
    expect(c.enRetard).toBe(0);
    expect(c.urgents).toBe(0);
    expect(c.prochaines).toEqual([]);
  });
});
