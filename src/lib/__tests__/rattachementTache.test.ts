/**
 * P127 — Une tâche se rattache à une mission, et seulement à la bonne.
 *
 * Défaut mesuré : la modale « Nouvelle tâche » ne proposait aucune mission et
 * `addTask` écrivait `missionId: null` en dur — le champ du modèle existait
 * depuis le début sans une seule écriture, et aucune mission ne pouvait montrer
 * ses tâches.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { missionCompatible, missionDeTache, missionsDuDossier, tachesDeMission } from "../rattachementTache";
import type { Mission, Task } from "../types";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

const mission = (id: string, companyId: string, title = `Mission ${id}`): Mission => ({
  id,
  organizationId: "org-1",
  companyId,
  title,
  type: "révision",
  status: "todo",
  assigneeId: null,
  dueDate: "2026-03-31",
  progress: 0,
});

const tache = (id: string, missionId: string | null, companyId: string | null = "cli-1"): Task => ({
  id,
  companyId,
  organizationId: "org-1",
  missionId,
  title: `Tâche ${id}`,
  status: "todo",
  priority: "medium",
  dueDate: "2026-03-31",
  assigneeId: null,
});

const missions = [mission("m1", "cli-1"), mission("m2", "cli-2"), mission("m3", "cli-1")];

describe("P127 > une mission appartient à un dossier", () => {
  it("ne propose que les missions du dossier choisi", () => {
    expect(missionsDuDossier(missions, "cli-1").map((m) => m.id)).toEqual(["m1", "m3"]);
    expect(missionsDuDossier(missions, "cli-2").map((m) => m.id)).toEqual(["m2"]);
  });

  it("une tâche de cabinet n'a aucune mission à proposer", () => {
    expect(missionsDuDossier(missions, "")).toEqual([]);
  });

  it("conserve l'ordre reçu", () => {
    expect(missionsDuDossier(missions, "cli-1").map((m) => m.title)).toEqual(["Mission m1", "Mission m3"]);
  });
});

describe("P127 > on ne rattache pas une tâche à la mission d'un autre dossier", () => {
  it("accepte la mission du dossier", () => {
    expect(missionCompatible("m1", missions, "cli-1")).toBe("m1");
  });

  it("refuse la mission d'un autre client", () => {
    expect(missionCompatible("m2", missions, "cli-1")).toBeNull();
  });

  it("refuse une mission inconnue, vide, ou sans dossier", () => {
    expect(missionCompatible("m-inconnue", missions, "cli-1")).toBeNull();
    expect(missionCompatible("", missions, "cli-1")).toBeNull();
    expect(missionCompatible("m1", missions, "")).toBeNull();
  });
});

describe("P127 > une tâche dit de quelle mission elle vient", () => {
  it("rend la mission rattachée", () => {
    expect(missionDeTache("m3", missions)?.title).toBe("Mission m3");
  });

  it("ne rend rien pour une tâche sans mission ou orpheline", () => {
    expect(missionDeTache(null, missions)).toBeNull();
    expect(missionDeTache("m-disparue", missions)).toBeNull();
  });

  it("compte les tâches d'une mission", () => {
    const taches = [tache("t1", "m1"), tache("t2", null), tache("t3", "m1"), tache("t4", "m2")];
    expect(tachesDeMission(taches, "m1").map((t) => t.id)).toEqual(["t1", "t3"]);
    expect(tachesDeMission(taches, "")).toEqual([]);
  });
});

describe("P127 > l'écran câble le rattachement (garde de source)", () => {
  const page = lire("src/pages/Missions.tsx");
  const actions = lire("src/lib/actions.ts");

  it("la modale « Tâche » propose les missions du dossier", () => {
    expect(page).toContain("const missionsTache = missionsDuDossier(missions, taskForm.companyId);");
    expect(page).toContain('aria-label={tr("missions.missionDeLaTache")}');
    expect(page).toContain("disabled={!taskForm.companyId}");
  });

  it("changer de dossier efface la mission choisie", () => {
    expect(page).toContain('onChange={(e) => setTaskForm({ ...taskForm, companyId: e.target.value, missionId: "" })}');
  });

  it("la création passe par la règle de compatibilité", () => {
    expect(page).toContain("missionCompatible(taskForm.missionId, missions, taskForm.companyId)");
  });

  it("`addTask` écrit désormais le rattachement", () => {
    expect(actions).toContain("missionId: string | null = null");
    expect(actions).toContain("missionId, title, status: \"todo\"");
    expect(actions).not.toContain("missionId: null, title, status: \"todo\"");
  });

  it("la mission compte ses tâches et la tâche nomme sa mission", () => {
    // P168 — le compte passe désormais par le résumé, qui décrit aussi les tâches.
    expect(page).toContain("tachesDeMission(tasks, m.id)");
    expect(page).toContain("resumeTachesDeMission(sesTaches, langue)");
    expect(page).toContain("missionDeTache(t.missionId, missions)");
  });
});
