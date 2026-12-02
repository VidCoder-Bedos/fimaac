/**
 * P120 — Un dossier vide n'est pas un dossier conforme.
 *
 * Défauts mesurés avant ce lot :
 *   · « Conformes » retenait `score >= 80 && issues === 0` — un dossier sans
 *     écriture passe les contrôles sur le vide et atteint 100 % ;
 *   · « Aucune anomalie 🎉 » s'affichait dès `openIssues === 0`, or ce nombre ne
 *     compte que les anomalies **déclarées** : les écarts C1…C9 et normatifs
 *     n'y sont pas (19 écarts sur la société 1 de la démo).
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  estConformeDossier,
  raisonAnomalies,
  raisonPortefeuilleVide,
} from "../raisonConformite";
import { seedDatabase } from "../seed";
import { movementsByAccount } from "../accounting";
import { runCoherenceChecks, mappingCoverage } from "../liasseEngine";
import { auditNormativeCoherence } from "../normative";
import { CHART_OF_ACCOUNTS } from "../chartOfAccounts";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

const base = { declarees: 0, koCoherence: 0, koNormatif: 0, avertissements: 0, ecritures: 40 };

describe("P120 > le vide n'est pas la conformité", () => {
  it("le défaut d'avant : un dossier sans écriture était « conforme » (score 100, 0 anomalie)", () => {
    expect(estConformeDossier({ entries: 0, score: 100, issues: 0 })).toBe(false);
  });

  it("un dossier réellement conforme reste conforme", () => {
    expect(estConformeDossier({ entries: 40, score: 100, issues: 0 })).toBe(true);
    expect(estConformeDossier({ entries: 1, score: 80, issues: 0 })).toBe(true);
  });

  it("un score trop bas ou une anomalie déclarée excluent, même avec des écritures", () => {
    expect(estConformeDossier({ entries: 40, score: 79, issues: 0 })).toBe(false);
    expect(estConformeDossier({ entries: 40, score: 100, issues: 1 })).toBe(false);
  });
});

describe("P120 > quatre vides d'anomalies, quatre phrases", () => {
  it("des anomalies déclarées : aucune raison à donner (la liste parle)", () => {
    expect(raisonAnomalies({ ...base, declarees: 2 })).toBeNull();
  });

  it("dossier sans escriture : « Rien à contrôler », ton neutre, et le « OK! » est démenti", () => {
    const r = raisonAnomalies({ ...base, ecritures: 0 })!;
    expect(r.titre).toBe("Rien à contrôler");
    expect(r.ton).toBe("neutre");
    expect(r.description).toContain("ne prouve rien");
    expect(r.description).not.toContain("🎉");
  });

  it("des écarts ouverts : aucune félicitation, et les écarts sont comptés", () => {
    const r = raisonAnomalies({ ...base, koCoherence: 19 })!;
    expect(r.titre).toBe("Aucune anomalie déclarée — mais des écarts ouverts");
    expect(r.ton).toBe("attention");
    expect(r.description).toContain("19 écart(s) de cohérence");
    expect(r.description).toContain("ne sont pas des anomalies déclarées");
    expect(r.titre).not.toContain("🎉");
  });

  it("les écarts normatifs comptent aussi", () => {
    const r = raisonAnomalies({ ...base, koNormatif: 3 })!;
    expect(r.description).toContain("3 écart(s) de plan normatif");
    expect(r.ton).toBe("attention");
  });

  it("des avertissements seuls ne sont pas des anomalies, mais ne sont pas rien", () => {
    const r = raisonAnomalies({ ...base, avertissements: 4 })!;
    expect(r.titre).toBe("Aucune anomalie déclarée");
    expect(r.ton).toBe("attention");
    expect(r.description).toContain("4 avertissement(s)");
  });

  it("la félicitation n'arrive que si tout est vide et qu'il y a des écritures", () => {
    const r = raisonAnomalies(base)!;
    expect(r.titre).toBe("Aucune anomalie 🎉");
    expect(r.ton).toBe("ok");
    expect(r.description).toContain("sur 40 écriture(s)");
  });
});

describe("P120 > le portefeuille vide dit où créer le dossier", () => {
  it("il nomme la cause et le geste, ailleurs", () => {
    const r = raisonPortefeuilleVide();
    expect(r.titre).toBe("Aucune entreprise à évaluer");
    expect(r.description).toContain("Entreprises");
    expect(r.description).toContain("à chaque écriture");
  });
});

describe("P120 > les cas réels de la démo", () => {
  const mesure = (companyId: string) => {
    const db = seedDatabase();
    const entries = db.entries.filter((e) => e.companyId === companyId);
    const rows = [...movementsByAccount(entries).entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([code, m]) => ({ code, label: "", debit: m.debit, credit: m.credit }));
    const coh = runCoherenceChecks([], rows);
    const norm = auditNormativeCoherence(entries, CHART_OF_ACCOUNTS, mappingCoverage(CHART_OF_ACCOUNTS).missing);
    const declarees = db.complianceIssues.filter((i) => i.companyId === companyId && !i.resolved).length;
    return { ecritures: entries.length, koCoherence: coh.koCount, koNormatif: norm.koCount, declarees };
  };

  it("société 1 : 19 écarts pour 1 anomalie déclarée — le cas du faux 🎉 avant correctif", () => {
    const db = seedDatabase();
    const m = mesure(db.companies[0].id);
    expect(m.ecritures).toBeGreaterThan(0);
    expect(m.koCoherence).toBe(19);
    // Avant P120 : `openIssues` (1) ≠ 0 donc la liste s'affichait ; mais dès que
    // les anomalies déclarées seraient résolues, la félicitation serait fausse.
    const r = raisonAnomalies({ ...m, declarees: 0, avertissements: 0 })!;
    expect(r.titre).toContain("écarts ouverts");
    expect(r.description).toContain("19 écart(s)");
  });

  it("société 2 : dossier sans écriture — « Rien à contrôler », jamais « conforme »", () => {
    const db = seedDatabase();
    const m = mesure(db.companies[1].id);
    expect(m.ecritures).toBe(0);
    expect(raisonAnomalies({ ...m, declarees: 0, avertissements: 0 })!.titre).toBe("Rien à contrôler");
    expect(estConformeDossier({ entries: m.ecritures, score: 100, issues: 0 })).toBe(false);
  });
});

describe("P120 > l'écran passe par ces fonctions (garde de source)", () => {
  const source = lire("src/pages/ConformityWorkshop.tsx");

  it("le compteur « Conformes » exige des écritures", () => {
    expect(source).toContain("estConformeDossier({ entries: p.entries, score: p.score, issues: p.issues })");
    expect(source).not.toContain("p.score >= 80 && p.issues === 0");
  });

  it("la carte d'un dossier vide le dit au lieu d'afficher 100 %", () => {
    // P130 : la phrase dit désormais aussi qu'il n'y a **pas de score** du tout.
    expect(source).toContain("Aucune écriture : rien à évaluer, donc pas de score");
  });

  it("l'onglet Anomalies est piloté par la raison", () => {
    expect(source).toContain("const raison = raisonAnomalies({");
    expect(source).toContain("ecritures: db.entries.filter((e) => e.companyId === companyId).length,");
    expect(source).toContain("title={raison?.titre ?? \"Aucune anomalie déclarée\"}");
    expect(source).toContain("description={raison?.description}");
    expect(source).not.toContain('title="Aucune anomalie 🎉"');
  });

  it("le portefeuille vide est nommé", () => {
    expect(source).toContain("raisonPortefeuilleVide()");
    expect(source).not.toContain('title="Aucune entreprise"');
  });
});
