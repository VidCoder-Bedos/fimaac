import { beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { getDB, resetDB, attendreMutations } from "../store";
import { setTaskStatus } from "../actions";
import { basculerStatut, estStatutTache, libelleStatutTache, phraseStatutTache } from "../statutTache";
import { ecartProgression, resumeTachesDeMission, tachesDeMission } from "../rattachementTache";

const lire = (p: string) => readFileSync(p, "utf8");
const flush = () => attendreMutations();

/**
 * P173 — la coche d'une tâche depuis la mission dépliée.
 *
 * Le geste existait dans la liste des tâches, pas dans le dépliage d'une
 * mission, et il n'écrivait **aucune** trace : le journal chaînait tous les
 * autres gestes, pas celui-là, et une tâche inconnue était avalée en silence.
 */
describe("P173 — une tâche se termine là où la mission la montre", () => {
  beforeEach(() => {
    resetDB();
  });

  it("la coche mène d'un état à l'autre, y compris depuis « en cours »", () => {
    expect(basculerStatut("todo")).toBe("done");
    expect(basculerStatut("in_progress")).toBe("done");
    expect(basculerStatut("done")).toBe("todo");
  });

  it("les trois états se disent en français, et rien d'autre n'est un état", () => {
    // P198 — le vocabulaire est sorti de l'export : il se lit par la fonction,
    // avec le français pour défaut (c'est le mot du journal).
    expect(libelleStatutTache("todo")).toBe("à faire");
    expect(libelleStatutTache("in_progress")).toBe("en cours");
    expect(libelleStatutTache("done")).toBe("terminée");
    expect(estStatutTache("done")).toBe(true);
    expect(estStatutTache("fini")).toBe(false);
    expect(estStatutTache(null)).toBe(false);
    expect(estStatutTache("")).toBe(false);
  });

  it("la phrase de trace dit le titre, l'avant et l'après", () => {
    expect(phraseStatutTache("Rapprochement bancaire janvier", "todo", "done"))
      .toBe("Tâche « Rapprochement bancaire janvier » : à faire → terminée.");
    expect(phraseStatutTache("  ", "done", "todo")).toBe("Tâche « sans titre » : terminée → à faire.");
  });

  it("cocher une tâche depuis la mission écrit le statut et laisse une trace", async () => {
    const t = getDB().tasks.find((x) => x.status === "todo")!;
    const avant = getDB().auditLogs.length;
    expect(setTaskStatus(t.id, "done")).toEqual({ ok: true });
    await flush();
    const apres = getDB();
    expect(apres.tasks.find((x) => x.id === t.id)!.status).toBe("done");
    expect(apres.auditLogs.length).toBe(avant + 1);
    const trace = apres.auditLogs.find((l) => l.action === "TASK_STATUS")!;
    expect(trace.entity).toBe("Task");
    expect(trace.entityId).toBe(t.id);
    expect(trace.after).toBe(`Tâche « ${t.title} » : à faire → terminée.`);
  });

  it("décocher dit le chemin inverse", async () => {
    const faite = getDB().tasks.find((x) => x.status === "done") ?? getDB().tasks[0]!;
    setTaskStatus(faite.id, "done");
    await flush();
    expect(setTaskStatus(faite.id, "todo")).toEqual({ ok: true });
    await flush();
    const traces = getDB().auditLogs.filter((l) => l.action === "TASK_STATUS").map((l) => l.after);
    expect(traces.some((t) => String(t).includes("terminée → à faire"))).toBe(true);
  });

  it("un statut inchangé ne trace rien : un geste nul n'est pas un événement", async () => {
    const t = getDB().tasks[0]!;
    const avant = getDB().auditLogs.length;
    expect(setTaskStatus(t.id, t.status)).toEqual({ ok: true });
    await flush();
    expect(getDB().auditLogs.length).toBe(avant);
  });

  it("une tâche inconnue est refusée nommément, et rien n'est écrit", async () => {
    const avant = getDB().auditLogs.length;
    const res = setTaskStatus("tache-inexistante", "done");
    await flush();
    expect(res.ok).toBe(false);
    expect(res.error).toContain("Tâche inconnue");
    expect(getDB().auditLogs.length).toBe(avant);
  });

  it("un statut inconnu est refusé et laisse la tâche intacte", async () => {
    const t = getDB().tasks[0]!;
    const statut = t.status;
    const avant = getDB().auditLogs.length;
    const res = setTaskStatus(t.id, "fini" as never);
    await flush();
    expect(res.ok).toBe(false);
    expect(res.error).toContain("Statut inconnu");
    expect(getDB().tasks.find((x) => x.id === t.id)!.status).toBe(statut);
    expect(getDB().auditLogs.length).toBe(avant);
  });

  it("cocher déplace l'écart des tâches sans toucher la progression déclarée", async () => {
    const db = getDB();
    const t = db.tasks.find((x) => x.missionId && x.status !== "done")!;
    const mission = db.missions.find((m) => m.id === t.missionId)!;
    const avantResume = resumeTachesDeMission(tachesDeMission(db.tasks, mission.id));
    const avantEcart = ecartProgression(mission.progress, tachesDeMission(db.tasks, mission.id));
    expect(setTaskStatus(t.id, "done")).toEqual({ ok: true });
    await flush();
    const apres = getDB();
    const taches = tachesDeMission(apres.tasks, mission.id);
    expect(resumeTachesDeMission(taches).faites).toBe(avantResume.faites + 1);
    // La progression **déclarée** ne bouge pas : c'est l'écart qui s'est déplacé,
    // et il reste à un humain de l'aligner (P170).
    expect(apres.missions.find((m) => m.id === mission.id)!.progress).toBe(mission.progress);
    expect(ecartProgression(apres.missions.find((m) => m.id === mission.id)!.progress, taches))
      .not.toEqual(avantEcart);
  });

  it("la coche existe dans le dépliage d'une mission, avec un libellé qui dit où elle mène", () => {
    const page = lire("src/pages/Missions.tsx");
    const depliage = page.slice(page.indexOf("mission-taches-"));
    expect(depliage).toContain("setTaskStatus(t.id, basculerStatut(t.status))");
    expect(depliage).toContain('aria-label={`${tr("missions.marquer")} « ${t.title} » ${tr("missions.comme")} ${libelleStatutTache(basculerStatut(t.status), langue)}`}');
  });
});
