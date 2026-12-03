import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resumeTachesDeMission, tachesDeMission } from "../rattachementTache";
import { seedDatabase } from "../seed";
import type { Task } from "../types";

const lire = (p: string) => readFileSync(p, "utf8");

const tache = (id: string, missionId: string | null, status: Task["status"] = "todo"): Task => ({
  id,
  companyId: "co-demo",
  organizationId: "org-demo",
  missionId,
  title: `Tâche ${id}`,
  status,
  priority: "medium",
  dueDate: "2026-02-01",
  assigneeId: null,
});

describe("P168 — une mission s'ouvre sur ses tâches", () => {
  it("le défaut mesuré d'avant : la carte affichait le compte, jamais les tâches", () => {
    // `tachesDeMission` existait déjà (P127) et servait à un `.length` : le
    // nombre s'affichait, la liste n'était atteignable d'aucun côté.
    const taches = [tache("a", "m1"), tache("b", "m1", "done")];
    expect(tachesDeMission(taches, "m1")).toHaveLength(2);
    expect(tachesDeMission(taches, "m1").map((t) => t.id)).toEqual(["a", "b"]);
  });

  it("le résumé parle français, y compris au singulier", () => {
    expect(resumeTachesDeMission([])).toEqual({ totales: 0, faites: 0, phrase: "Aucune tâche rattachée" });
    expect(resumeTachesDeMission([tache("a", "m1")]).phrase).toBe("1 tâche, à faire");
    expect(resumeTachesDeMission([tache("a", "m1", "done")]).phrase).toBe("1 tâche, terminée");
    expect(resumeTachesDeMission([tache("a", "m1"), tache("b", "m1", "done")]).phrase).toBe("2 tâches · 1 terminée · 1 à faire");
    expect(resumeTachesDeMission([tache("a", "m1"), tache("b", "m1", "done"), tache("c", "m1", "done")]).phrase).toBe("3 tâches · 2 terminées · 1 à faire");
    // Tout fait : on ne dit pas « 0 à faire ».
    expect(resumeTachesDeMission([tache("a", "m1", "done"), tache("b", "m1", "done")]).phrase).toBe("2 tâches · 2 terminées");
    // Rien de fait : on ne dit pas « 0 terminée ».
    expect(resumeTachesDeMission([tache("a", "m1"), tache("b", "m1"), tache("c", "m1")]).phrase).toBe("3 tâches · 3 à faire");
  });

  it("le résumé ne compte que les tâches de la mission demandée", () => {
    const taches = [tache("a", "m1"), tache("b", "m2"), tache("c", null)];
    expect(resumeTachesDeMission(tachesDeMission(taches, "m1")).totales).toBe(1);
    expect(resumeTachesDeMission(tachesDeMission(taches, "m2")).totales).toBe(1);
    expect(resumeTachesDeMission(tachesDeMission(taches, "m9")).totales).toBe(0);
  });

  it("sur la démonstration, chaque mission a sa tâche et son compte", () => {
    const db = seedDatabase();
    const missions = db.missions;
    const taches = db.tasks;
    expect(missions).toHaveLength(3);
    for (const m of missions) {
      expect(resumeTachesDeMission(tachesDeMission(taches, m.id)).totales).toBe(1);
    }
    // Le total des missions couvre bien toutes les tâches rattachées.
    const rattachees = missions.reduce((n, m) => n + tachesDeMission(taches, m.id).length, 0);
    expect(rattachees).toBe(taches.filter((t) => t.missionId).length);
  });

  it("l'écran déplie et replie (gardes de source)", () => {
    const page = lire("src/pages/Missions.tsx");
    // Un bouton par mission, qui annonce son état et ce qu'il commande.
    expect(page).toContain("aria-expanded={ouverte}");
    expect(page).toContain("aria-controls={`mission-taches-${m.id}`}");
    expect(page).toContain("onClick={() => setMissionOuverte(ouverte ? null : m.id)}");
    // Une seule mission ouverte à la fois : un dépliage, pas un accordéon multiple.
    expect(page).toContain("const [missionOuverte, setMissionOuverte] = useState<string | null>(null)");
    // La liste n'apparaît que dépliée : repliée, elle n'est pas dans le DOM.
    expect(page).toContain("{ouverte && (");
    // Les tâches sont nommées, datées et marquées faites.
    expect(page).toContain("{sesTaches.map((t) => (");
    expect(page).toContain("échéance {formatDate(t.dueDate)}");
    expect(page).toContain('t.status === "done" ? "text-slate-500 line-through" : "text-slate-700"');
    // Une mission sans tâche le dit, et dit où l'on rattache.
    expect(page).toContain("une tâche se rattache depuis la liste des tâches");
  });
});
