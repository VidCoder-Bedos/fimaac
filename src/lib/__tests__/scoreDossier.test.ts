/**
 * P130 — Un dossier sans écriture n'a pas de score.
 *
 * P120 avait neutralisé l'affichage ; la formule 60/30/10 continuait de rendre
 * 100 sur un dossier vide — un nombre qui existait, qui remontait dans la moyenne
 * du portefeuille, et qui ne mesurait rien.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { libelleScore, scoreConformite, scoreMoyen } from "../scoreDossier";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

describe("P130 > un dossier sans écriture n'a pas de score", () => {
  it("aucune écriture : le score n'existe pas (ni 100, ni 0)", () => {
    expect(scoreConformite({ ecritures: 0, coherence: 100, normative: 100, anomalies: 0 })).toBeNull();
  });

  it("une seule écriture suffit à ce que le score existe", () => {
    expect(scoreConformite({ ecritures: 1, coherence: 100, normative: 100, anomalies: 0 })).toBe(100);
  });

  it("la pondération 60/30/10 ne bouge pas", () => {
    // 100×0,6 + 50×0,3 + 100×0,1 = 60 + 15 + 10 = 85
    expect(scoreConformite({ ecritures: 12, coherence: 100, normative: 50, anomalies: 0 })).toBe(85);
  });

  it("un dossier réel de la démo : 19 écarts, plan à 100, 1 anomalie", () => {
    // cohérence 80 → 48 · normatif 100 → 30 · anomalies 1 → 88 → 8,8 · total 86,8 → 87
    expect(scoreConformite({ ecritures: 102, coherence: 80, normative: 100, anomalies: 1 })).toBe(87);
  });
});

describe("P130 > la part des anomalies est une règle, pas une constante recopiée", () => {
  // La part des anomalies pèse 10 % du score ; avec cohérence et normatif à 0,
  // le score ne dit plus qu'elle.
  const part = (anomalies: number) => scoreConformite({ ecritures: 1, coherence: 0, normative: 0, anomalies });

  it("aucune anomalie vaut 100 (soit 10 points)", () => {
    expect(part(0)).toBe(10);
  });

  it("−12 par anomalie ouverte, plancher à 0", () => {
    expect(part(1)).toBe(9); // 88 × 0,1 = 8,8
    expect(part(3)).toBe(6); // 64 × 0,1 = 6,4
    expect(part(20)).toBe(0);
  });
});

describe("P130 > la moyenne ne compte que les dossiers évalués", () => {
  it("un dossier sans score ne tire pas la moyenne", () => {
    expect(scoreMoyen([100, null, 50])).toBe(75);
  });

  it("aucun dossier évalué : pas de moyenne", () => {
    expect(scoreMoyen([null, null])).toBeNull();
    expect(scoreMoyen([])).toBeNull();
  });

  it("l'écran écrit un tiret là où il n'y a rien", () => {
    expect(libelleScore(null)).toBe("—");
    expect(libelleScore(0)).toBe("0%");
    expect(libelleScore(87)).toBe("87%");
  });
});

describe("P130 > l'atelier passe par la règle (garde de source)", () => {
  const page = lire("src/pages/ConformityWorkshop.tsx");
  const hook = lire("src/lib/liveCoherence.ts");

  it("plus aucune formule 60/30/10 recopiée à la main", () => {
    expect(hook).not.toContain("* 0.6");
    expect(hook.split("scoreConformite({ ecritures: entries.length").length - 1).toBe(2);
  });

  it("la carte d'un dossier sans score n'affiche pas d'anneau", () => {
    expect(page).toContain("{p.score === null ? (");
    expect(page).toContain("donc pas de score — ni 100 % ni 0 %");
  });

  it("la moyenne et le badge passent par le libellé commun", () => {
    expect(page).toContain("const avgScore = scoreMoyen(portfolio.map((p) => p.score));");
    expect(page).toContain("value={libelleScore(avgScore)}");
    expect(page).toContain("Score — (aucune écriture)");
  });
});
