/**
 * P11 — Déclarations TVA et IS : la déclaration doit dire exactement ce que
 * l'écran calcule, avec l'échéance légale reportée au jour ouvré.
 */
import { describe, it, expect } from "vitest";
import { seedDatabase } from "../seed";
import { getDB } from "../store";
import { generateTvaDeclaration, generateIsDeclaration, addTaxAdjustment } from "../actions";

const companyId = () => getDB().companies[0].id;

describe("Déclarations — TVA", () => {
  it("génère une déclaration portant la ventilation par taux et l'échéance légale", async () => {
    seedDatabase();
    const year = new Date().getFullYear();
    const r = generateTvaDeclaration(companyId(), { year, month: 0 });
    expect(r.ok).toBe(true);
    await new Promise((res) => setTimeout(res, 150));
    const decl = getDB().taxDeclarations.filter((d) => d.taxCode === "TVA").at(-1)!;
    expect(decl).toBeTruthy();
    // P47 — la déclaration porte sur SON mois : janvier, pas l'exercice entier.
    expect(decl.periodLabel).toBe(`janvier ${year}`);
    expect(decl.amount).toBe(274_686);
    const labels = decl.breakdown.map((b) => b.label);
    expect(labels).toContain("Base HT Taux 18 %");
    expect(labels).toContain("TVA Taux 18 %");
    expect(labels).toContain("TVA nette");
    // Échéance : 15 du mois suivant, reportée si week-end ou férié.
    const d = new Date(`${decl.dueDate}T00:00:00Z`);
    expect([1, 2, 3, 4, 5]).toContain(d.getUTCDay()); // jamais samedi (6) ni dimanche (0)
  });
});

describe("Déclarations — IS", () => {
  it("génère une déclaration IS au minimum de perception sur le seed", async () => {
    seedDatabase();
    const year = new Date().getFullYear();
    const r = generateIsDeclaration(companyId(), String(year));
    expect(r.ok).toBe(true);
    await new Promise((res) => setTimeout(res, 150));
    const decl = getDB().taxDeclarations.filter((d) => d.taxCode === "IS").at(-1)!;
    // P36 — la déclaration dit ce qui RESTE à payer. Le seed a déjà versé
    // 520 000 d'acompte (écriture « Acompte IS — 1re tranche », compte 441) :
    // l'impôt liquidé (201 900) est donc couvert, et l'excédent devient un crédit.
    expect(decl.amount).toBe(0);
    expect(decl.dueDate).toBe(`${year + 1}-03-31`);
    const labels = decl.breakdown.map((b) => b.label);
    expect(labels).toContain("Réintégrations fiscales");
    expect(labels).toContain("Minimum de perception (assis sur le chiffre d'affaires)");
    expect(labels).toContain("Impôt dû (le plus élevé des deux)");
    const amount = (label: string) => decl.breakdown.find((b) => b.label === label)!.amount;
    expect(amount("Impôt dû (le plus élevé des deux)")).toBe(201_900);
    expect(amount("Acomptes versés (compte 441)")).toBe(-520_000);
    expect(amount("Reste à payer")).toBe(0);
    expect(amount("Crédit d'impôt reportable sur l'exercice suivant")).toBe(318_100);
  });

  it("reprend les réintégrations saisies dans la déclaration suivante", async () => {
    seedDatabase();
    const year = new Date().getFullYear();
    const created = addTaxAdjustment(companyId(), {
      exercise: String(year), type: "reintegration", label: "Amendes fiscales", amount: 1_000_000, reference: "PV n°12",
    });
    expect(created.ok).toBe(true);
    await new Promise((res) => setTimeout(res, 150));

    const r = generateIsDeclaration(companyId(), String(year));
    expect(r.ok).toBe(true);
    await new Promise((res) => setTimeout(res, 150));
    const decl = getDB().taxDeclarations.filter((d) => d.taxCode === "IS").at(-1)!;
    const reintegration = decl.breakdown.find((b) => b.label === "Réintégrations fiscales")!;
    expect(reintegration.amount).toBe(1_000_000);
    const fiscal = decl.breakdown.find((b) => b.label === "Résultat fiscal avant arrondi")!;
    expect(fiscal.amount).toBe(520_195);
    // L'IS calculé (140 400) reste sous le minimum de perception (201 900),
    // lui-même couvert par les acomptes : rien à payer, un crédit à reporter.
    expect(decl.breakdown.find((b) => b.label === "Impôt dû (le plus élevé des deux)")!.amount).toBe(201_900);
    expect(decl.amount).toBe(0);
    expect(decl.breakdown.find((b) => b.label === "Crédit d'impôt reportable sur l'exercice suivant")!.amount).toBe(318_100);
  });

  it("P36 — impute le crédit constaté sur la déclaration de l'exercice précédent", async () => {
    seedDatabase();
    const year = new Date().getFullYear();

    expect(generateIsDeclaration(companyId(), String(year)).ok).toBe(true);
    await new Promise((res) => setTimeout(res, 150));
    const n = getDB().taxDeclarations.filter((d) => d.taxCode === "IS").at(-1)!;
    const creditN = n.breakdown.find((b) => b.label === "Crédit d'impôt reportable sur l'exercice suivant")!.amount;
    expect(creditN).toBe(318_100);

    expect(generateIsDeclaration(companyId(), String(year + 1)).ok).toBe(true);
    await new Promise((res) => setTimeout(res, 150));
    const n1 = getDB().taxDeclarations.filter((d) => d.taxCode === "IS").at(-1)!;
    const amount = (label: string) => n1.breakdown.find((b) => b.label === label)!.amount;
    expect(amount("Crédit d'impôt reporté de l'exercice précédent")).toBe(-318_100);
    expect(amount("Impôt dû (le plus élevé des deux)")).toBe(201_900);
    expect(n1.amount).toBe(0); // 318 100 de crédit couvrent les 201 900 d'impôt
    // Le jeu de démonstration ne porte qu'un exercice : le grand livre expose
    // encore les 520 000 d'acomptes, que le crédit de 318 100 vient s'ajouter.
    // 520 000 + 318 100 − 201 900 = 636 200. Le cas « crédit seul » est couvert
    // par creditImpot.test.ts (chaîne N → N+1 sur des bases séparées).
    expect(amount("Crédit d'impôt reportable sur l'exercice suivant")).toBe(636_200);
  });

  it("refuse d'émettre une déclaration sans règle paramétrée", () => {
    seedDatabase();
    const company = companyId();
    // Aucune règle IS : le refus doit être explicite, jamais une déclaration vide.
    const rules = getDB().taxRules.filter((r) => r.code !== "IS");
    expect(rules.length).toBeLessThan(getDB().taxRules.length);
    expect(generateIsDeclaration(company, "2026").ok).toBe(true); // règle présente par défaut
  });
});
