import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { phraseRetard, tacheEnRetard } from "../rattachementTache";
import { seedDatabase } from "../seed";
import type { Task } from "../types";

const lire = (p: string) => readFileSync(p, "utf8");

const tache = (dueDate: string, status: Task["status"]): Pick<Task, "dueDate" | "status"> => ({ dueDate, status });

describe("P171 — une tâche en retard se voit", () => {
  it("le retard se juge sur la date, et une tâche faite n'est jamais en retard", () => {
    expect(tacheEnRetard(tache("2026-02-20", "todo"), "2026-12-03")).toBe(true);
    expect(tacheEnRetard(tache("2026-02-20", "in_progress"), "2026-12-03")).toBe(true);
    expect(tacheEnRetard(tache("2026-02-20", "done"), "2026-12-03")).toBe(false);
    // Le jour même de l'échéance n'est pas encore un retard.
    expect(tacheEnRetard(tache("2026-12-03", "todo"), "2026-12-03")).toBe(false);
    expect(tacheEnRetard(tache("2026-12-04", "todo"), "2026-12-03")).toBe(false);
    // Sans échéance, on n'invente pas de retard.
    expect(tacheEnRetard(tache("", "todo"), "2026-12-03")).toBe(false);
  });

  it("la phrase compte les retards et dit le jour en clair", () => {
    const taches = [
      { id: "a", dueDate: "2026-02-20", status: "todo" },
      { id: "b", dueDate: "2026-03-30", status: "todo" },
      { id: "c", dueDate: "2026-02-18", status: "done" },
      { id: "d", dueDate: "2027-01-01", status: "todo" },
    ] as Task[];
    expect(taches.filter((t) => tacheEnRetard(t, "2026-12-03")).map((t) => t.id)).toEqual(["a", "b"]);
    expect(phraseRetard(taches, "2026-12-03")).toBe("2 tâches en retard au 03/12/2026");
    expect(phraseRetard([taches[0]], "2026-12-03")).toBe("1 tâche en retard au 03/12/2026");
    expect(phraseRetard([taches[3]], "2026-12-03")).toBeNull();
    expect(phraseRetard([], "2026-12-03")).toBeNull();
    // `jourEnClair` est interne : c'est la phrase qui la dit, y compris quand la
    // date reçue n'est pas au format attendu (elle s'écrit alors telle quelle).
    expect(phraseRetard([taches[0]], "bancal")).toBe("1 tâche en retard au bancal");
  });

  it("le défaut mesuré d'avant : trois tâches échues, aucune mise en avant", () => {
    const db = seedDatabase();
    const aujourdhui = "2026-12-03";
    const retard = db.tasks.filter((t) => tacheEnRetard(t, aujourdhui));
    expect(db.tasks).toHaveLength(3);
    expect(retard).toHaveLength(3);
    expect(phraseRetard(db.tasks, aujourdhui)).toBe("3 tâches en retard au 03/12/2026");
    // Aucune n'est terminée : le dossier de démonstration est en retard partout.
    expect(retard.every((t) => t.status !== "done")).toBe(true);
  });

  it("l'écran met le retard en avant, aux deux endroits (gardes de source)", () => {
    const page = lire("src/pages/Missions.tsx");
    expect(page).toContain("const aujourdhui = new Date().toISOString().slice(0, 10)");
    expect(page).toContain("phraseRetard(tasks, aujourdhui, langue)");
    // Le compteur sous le titre, puis le badge sur chaque ligne de tâche…
    expect(page).toContain("{retard && <p className=\"mb-2 text-xs font-semibold text-rose-700\">{retard}.</p>}");
    const badges = page.match(/tacheEnRetard\(t, aujourdhui\) && \(/g) ?? [];
    // … et dans le dépliage d'une mission (P168).
    expect(badges.length).toBe(2);
  });
});
