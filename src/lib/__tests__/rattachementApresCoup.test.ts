import { beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { getDB, resetDB, attendreMutations } from "../store";
import { setTaskMission } from "../actions";
import { texteRattachement, verifierRattachementTache } from "../rattachementTache";
import type { Mission } from "../types";

const lire = (p: string) => readFileSync(p, "utf8");

const mission = (o: Pick<Mission, "id" | "companyId" | "title">): Mission => ({
  organizationId: "org-demo",
  type: "audit",
  status: "in_progress",
  assigneeId: null,
  dueDate: "2026-03-31",
  progress: 40,
  ...o,
});

const M1 = mission({ id: "m1", companyId: "co-demo", title: "Clôture annuelle" });
const M2 = mission({ id: "m2", companyId: "co-demo-2", title: "Révision comptable T1" });

describe("P167 — une tâche se rattache à une mission, même après coup", () => {
  it("détacher est toujours permis : c'est le geste qui répare", () => {
    expect(verifierRattachementTache({ companyId: "co-demo" }, [M1], null)).toEqual({ ok: true, missionId: null });
    // Une tâche de cabinet elle aussi : elle n'a simplement rien à détacher.
    expect(verifierRattachementTache({ companyId: null }, [M1], "")).toEqual({ ok: true, missionId: null });
  });

  it("une tâche de cabinet n'accepte pas une mission de dossier", () => {
    const verdict = verifierRattachementTache({ companyId: null }, [M1], "m1");
    expect(verdict.ok).toBe(false);
    expect(verdict.ok === false && verdict.error).toContain("tâche de cabinet");
  });

  it("une mission d'un autre dossier est refusée, et la phrase dit laquelle", () => {
    const verdict = verifierRattachementTache({ companyId: "co-demo" }, [M1, M2], "m2");
    expect(verdict.ok).toBe(false);
    expect(verdict.ok === false && verdict.error).toBe("La mission « Révision comptable T1 » n'appartient pas au dossier de la tâche.");
  });

  it("une mission inconnue ne s'invente pas", () => {
    const verdict = verifierRattachementTache({ companyId: "co-demo" }, [M1], "m9");
    expect(verdict.ok).toBe(false);
    expect(verdict.ok === false && verdict.error).toContain("Mission inconnue");
  });

  it("la bonne mission est acceptée, et la phrase d'audit dit le geste", () => {
    expect(verifierRattachementTache({ companyId: "co-demo" }, [M1, M2], "m1")).toEqual({ ok: true, missionId: "m1" });
    expect(texteRattachement(M1)).toBe("Tâche rattachée à la mission « Clôture annuelle »");
    expect(texteRattachement(null)).toBe("Tâche détachée de sa mission");
  });
});

describe("P167 — le geste sur le dossier de démonstration", () => {
  /** `mutate` est asynchrone (file d'écriture de `store.ts`) : on laisse le flush se faire. */
  const flush = () => attendreMutations();

  beforeEach(() => {
    resetDB();
  });

  const trace = () => getDB().auditLogs.filter((l) => l.action === "AFFECT_TASK_MISSION");

  it("défaut mesuré d'avant : la mission s'écrivait à la création et jamais après", () => {
    // Les trois tâches de la démonstration portent une mission… et rien ne
    // permettait de la changer : aucune trace de rattachement n'existe.
    expect(getDB().tasks).toHaveLength(3);
    expect(getDB().tasks.every((t) => t.missionId)).toBe(true);
    expect(trace()).toHaveLength(0);
  });

  it("rattache une tâche sans mission à une mission de son dossier, et le trace", async () => {
    // Une tâche orpheline, exactement le cas qu'aucun écran ne pouvait réparer.
    getDB().tasks.push({ id: "t9", companyId: "co-demo", organizationId: getDB().organizations[0].id, missionId: null, title: "Tâche sans mission", status: "todo", priority: "low", dueDate: "2026-02-01", assigneeId: null });
    const avant = trace().length;
    expect(setTaskMission("t9", "m1").ok).toBe(true);
    await flush();
    expect(getDB().tasks.find((t) => t.id === "t9")!.missionId).toBe("m1");
    const logs = trace();
    expect(logs.length).toBe(avant + 1);
    expect(logs[0].entity).toBe("Task");
    expect(logs[0].entityId).toBe("t9");
    expect(logs[0].after).toBe("Tâche rattachée à la mission « Clôture annuelle »");
    expect(logs[0].hash).toBeTruthy(); // la trace entre dans la chaîne scellée
  });

  it("détache une tâche de sa mission, et le trace aussi", async () => {
    expect(setTaskMission("t1", null).ok).toBe(true);
    await flush();
    expect(getDB().tasks.find((t) => t.id === "t1")!.missionId).toBeNull();
    expect(trace()[0].after).toBe("Tâche détachée de sa mission");
  });

  it("refuse la mission d'un autre dossier, sans rien écrire ni tracer", () => {
    const avant = getDB().tasks.find((t) => t.id === "t1")!.missionId;
    const refus = setTaskMission("t1", "m2"); // m2 est une mission de co-demo-2
    expect(refus.ok).toBe(false);
    expect(refus.error).toContain("n'appartient pas au dossier");
    expect(getDB().tasks.find((t) => t.id === "t1")!.missionId).toBe(avant);
    expect(trace()).toHaveLength(0);
  });

  it("ne trace rien quand le geste ne change rien", () => {
    expect(setTaskMission("t1", "m1").ok).toBe(true); // déjà rattachée à m1
    expect(trace()).toHaveLength(0);
  });

  it("une tâche inconnue est refusée par son nom", () => {
    const refus = setTaskMission("t-inconnue", "m1");
    expect(refus.ok).toBe(false);
    expect(refus.error).toContain("Tâche inconnue");
  });

  it("l'écran permet le geste (garde de source)", () => {
    const page = lire("src/pages/Missions.tsx");
    expect(page).toContain("setTaskMission");
    expect(page).toContain("onChange={(e) => setTaskMission(t.id, e.target.value || null)}");
    // Chaque sélecteur est nommé par sa tâche : deux tâches, deux noms.
    expect(page).toContain('aria-label={`${tr("missions.missionDeLaTache")} « ${t.title} »`}');
    // Une tâche de cabinet n'affiche pas de sélecteur : elle n'a pas de dossier.
    expect(page).toContain("{t.companyId ? (");
  });
});
