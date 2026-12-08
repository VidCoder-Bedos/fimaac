/**
 * P117 — Missions et tâches : deux vides qui nomment, des lignes qui portent
 * leur dossier.
 *
 * Défauts mesurés avant ce lot :
 *   · deux vides à deux mots (« Aucune mission », « Aucune tâche ») ;
 *   · l'organisation « plateforme » de la démo n'a aucun dossier client — le
 *     bouton « Mission » y ouvre une modale sans client possible ;
 *   · la modale « Tâche » appelait `addTask(null, …)` : toute tâche créée depuis
 *     cet écran naissait sans dossier et sa ligne commençait par « · ».
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { libelleDossier, raisonVideMissions, raisonVideTaches } from "../videMissions";
import { seedDatabase } from "../seed";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

describe("P117 > le vide des missions dit d'où vient la mission", () => {
  it("sans dossier client, le geste est ailleurs : pas de bouton, et la phrase renvoie à Entreprises", () => {
    const r = raisonVideMissions(0);
    expect(r.titre).toBe("Aucun dossier client");
    expect(r.geste).toBeNull();
    expect(r.description).toContain("Entreprises");
    expect(r.description).not.toContain("🎉");
  });

  it("avec des dossiers, le geste est ici et il est nommé", () => {
    const r = raisonVideMissions(2);
    expect(r.titre).toBe("Aucune mission");
    expect(r.geste).toBe("Créer une mission");
    expect(r.description).toContain("avancement");
    expect(r.description).toContain("n'écrit rien en comptabilité");
  });

  it("les deux titres diffèrent : deux causes, deux phrases", () => {
    expect(raisonVideMissions(0).titre).not.toBe(raisonVideMissions(2).titre);
  });
});

describe("P117 > le vide des tâches dit ce qu'est une tâche", () => {
  it("sans mission, il dit qu'une tâche peut rester au cabinet ou se rattacher", () => {
    const r = raisonVideTaches(0);
    expect(r.titre).toBe("Aucune tâche");
    expect(r.geste).toBe("Créer une tâche");
    expect(r.description).toContain("rattacher à un dossier");
  });

  it("avec des missions, il dit qu'une tâche peut détailler une mission", () => {
    const r = raisonVideTaches(3);
    expect(r.description).toContain("détailler une mission");
    expect(r.geste).toBe("Créer une tâche");
  });
});

describe("P117 > une ligne ne commence pas par « · »", () => {
  it("une tâche de cabinet est nommée, pas laissée dans le vide", () => {
    expect(libelleDossier(null, undefined)).toBe("Sans dossier client");
  });

  it("un dossier supprimé ou inconnu est nommé", () => {
    expect(libelleDossier("co-x", undefined)).toBe("Dossier introuvable");
    expect(libelleDossier("co-x", "   ")).toBe("Dossier introuvable");
  });

  it("un dossier connu rend son nom", () => {
    expect(libelleDossier("co-demo", "SARL Technologie Lomé")).toBe("SARL Technologie Lomé");
  });

  it("jamais la chaîne vide, jamais « undefined »", () => {
    for (const nom of [undefined, "", "  ", "X"]) {
      const libelle = libelleDossier(nom === undefined ? "co-1" : null, nom);
      expect(libelle.trim()).not.toBe("");
      expect(libelle).not.toContain("undefined");
    }
  });
});

describe("P117 > les cas réels de la démo", () => {
  it("l'organisation plateforme n'a aucun dossier : son vide de missions est nommé", () => {
    const db = seedDatabase();
    const plateforme = db.organizations.find((o) => o.id === "org-platform")!;
    const dossiers = db.companies.filter((c) => c.organizationId === plateforme.id);
    expect(dossiers).toHaveLength(0);
    expect(raisonVideMissions(dossiers.length).titre).toBe("Aucun dossier client");
  });

  it("le cabinet de démonstration a des dossiers, des missions et des tâches", () => {
    const db = seedDatabase();
    const cabinet = db.organizations.find((o) => o.id === "org-cabinet-demo")!;
    expect(db.companies.filter((c) => c.organizationId === cabinet.id).length).toBe(2);
    expect(db.missions.filter((m) => m.organizationId === cabinet.id).length).toBe(3);
    expect(db.tasks.filter((t) => t.organizationId === cabinet.id).length).toBe(3);
    expect(raisonVideMissions(2).geste).toBe("Créer une mission");
  });

  it("les tâches de la démo portent toutes un dossier connu : le libellé les nomme", () => {
    const db = seedDatabase();
    const cabinet = db.organizations.find((o) => o.id === "org-cabinet-demo")!;
    const companies = db.companies.filter((c) => c.organizationId === cabinet.id);
    const tasks = db.tasks.filter((t) => t.organizationId === cabinet.id);
    for (const t of tasks) {
      const nom = companies.find((c) => c.id === t.companyId)?.name;
      expect(libelleDossier(t.companyId, nom)).toBe(nom);
    }
  });
});

describe("P117 > l'écran passe par ces fonctions (garde de source)", () => {
  const source = lire("src/pages/Missions.tsx");

  it("les deux vides sont pilotés par la raison, avec leur geste", () => {
    expect(source).toContain("raisonVideMissions(companies.length, langue)");
    expect(source).toContain("raisonVideTaches(missions.length, langue)");
    expect(source).toContain("title={videMissions.titre}");
    expect(source).toContain("title={videTaches.titre}");
    expect(source).toContain("description={videMissions.description}");
    expect(source).toContain("description={videTaches.description}");
    expect(source).toContain("action={videMissions.geste ?");
    expect(source).toContain("action={videTaches.geste ?");
    expect(source).not.toContain('title="Aucune mission"');
    expect(source).not.toContain('title="Aucune tâche"');
  });

  it("les deux lignes portent leur dossier par la fonction", () => {
    expect(source).toContain("{libelleDossier(m.companyId, c?.name, langue)}");
    expect(source).toContain("{libelleDossier(t.companyId, c?.name, langue)}");
    expect(source).not.toContain('{c?.name} ·');
  });

  it("la tâche créée ici porte son dossier : le champ existe et l'appel le transmet", () => {
    expect(source).toContain('label={tr("missions.champClientOptionnel")}');
    expect(source).toContain("addTask(taskForm.companyId || null");
    expect(source).not.toContain("addTask(null,");
  });
});
