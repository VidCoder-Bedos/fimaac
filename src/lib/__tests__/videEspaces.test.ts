/**
 * P122 — Les trois derniers vides de l'item 14.
 *
 * Défauts mesurés avant ce lot : « Aucun cabinet » servait deux situations (aucun
 * cabinet inscrit / recherche sans résultat), « Aucune entreprise » sur le
 * portefeuille d'un cabinet ne disait pas que ce portefeuille se remplit chez le
 * cabinet, et l'Assistant IA s'arrêtait sur « Aucune entreprise » sans dire qu'il
 * répond sur un dossier.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  raisonAssistantSansDossier,
  raisonListeCabinets,
  raisonPortefeuilleCabinet,
} from "../videEspaces";
import { seedDatabase } from "../seed";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

describe("P122 > deux vides de cabinets, deux causes", () => {
  it("une recherche qui ne trouve rien nomme la recherche et le geste", () => {
    const r = raisonListeCabinets(3, 0, "zzz")!;
    expect(r.titre).toBe("Aucun cabinet ne correspond à « zzz »");
    expect(r.description).toContain("3 cabinet(s) sont inscrits");
    expect(r.reinitialiser).toBe(true);
  });

  it("aucun cabinet inscrit ne parle pas de recherche", () => {
    const r = raisonListeCabinets(0, 0, "")!;
    expect(r.titre).toBe("Aucun cabinet inscrit");
    expect(r.description).toContain("dès qu'il crée son espace");
    expect(r.reinitialiser).toBe(false);
  });

  it("une recherche d'espaces ne cite pas de chaîne vide", () => {
    expect(raisonListeCabinets(3, 0, "  ")!.titre).toBe("Aucun cabinet affiché");
  });

  it("des résultats ne produisent aucune raison", () => {
    expect(raisonListeCabinets(3, 2, "fimaac")).toBeNull();
  });
});

describe("P122 > le portefeuille d'un cabinet", () => {
  it("dit qui remplit le portefeuille : le cabinet, pas la plateforme", () => {
    const r = raisonPortefeuilleCabinet();
    expect(r.titre).toBe("Aucune entreprise dans ce cabinet");
    expect(r.description).toContain("depuis l'espace du cabinet");
    expect(r.description).toContain("pas depuis la plateforme");
  });
});

describe("P122 > l'assistant sans dossier", () => {
  it("dit d'où viennent ses chiffres et où choisir le dossier", () => {
    const r = raisonAssistantSansDossier();
    expect(r.titre).toBe("Aucune entreprise sélectionnée");
    expect(r.description).toContain("en-tête");
    expect(r.description).toContain("écritures de ce dossier");
    expect(r.description).toContain("non vérifiée");
  });
});

describe("P122 > les cas réels de la démo", () => {
  it("la plateforme voit les cabinets, donc la recherche est le cas courant", () => {
    const db = seedDatabase();
    const cabinets = db.organizations.filter((o) => o.type === "cabinet");
    expect(cabinets.length).toBeGreaterThan(0);
    const r = raisonListeCabinets(cabinets.length, 0, "introuvable")!;
    expect(r.reinitialiser).toBe(true);
    expect(r.description).toContain(`${cabinets.length} cabinet(s)`);
  });

  it("chaque cabinet de démonstration a un portefeuille non vide (le vide reste un cas d'arrivée)", () => {
    const db = seedDatabase();
    for (const org of db.organizations.filter((o) => o.type === "cabinet")) {
      expect(db.companies.filter((c) => c.organizationId === org.id).length).toBeGreaterThan(0);
    }
  });
});

describe("P122 > les écrans passent par ces fonctions (garde de source)", () => {
  const admin = lire("src/pages/AdminPages.tsx");
  const assistant = lire("src/pages/AIAssistant.tsx");

  it("la liste des cabinets est pilotée par la raison, avec le geste", () => {
    expect(admin).toContain("const videCabinets = raisonListeCabinets(cabinets.length, list.length, q, langue);");
    expect(admin).toContain("title={videCabinets?.titre");
    expect(admin).toContain("description={videCabinets?.description}");
    expect(admin).toContain('onClick={() => setQ("")}');
    expect(admin).not.toContain('title="Aucun cabinet"');
  });

  it("le portefeuille du cabinet dit qui le remplit", () => {
    expect(admin).toContain("const videPortefeuille = raisonPortefeuilleCabinet(langue);");
    expect(admin).toContain("title={videPortefeuille.titre}");
    expect(admin).not.toContain('title="Aucune entreprise"');
  });

  it("l'assistant sans dossier nomme sa cause", () => {
    expect(assistant).toContain("const r = raisonAssistantSansDossier();");
    expect(assistant).toContain("title={r.titre}");
    expect(assistant).toContain("description={r.description}");
    expect(assistant).not.toContain('title="Aucune entreprise"');
  });
});
