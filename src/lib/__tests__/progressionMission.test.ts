import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { ecartProgression } from "../rattachementTache";
import { seedDatabase } from "../seed";
import type { Task } from "../types";

const lire = (p: string) => readFileSync(p, "utf8");

/** `progressionDesTaches` est interne : on la lit par l'écart qu'elle produit. */
const calcule = (taches: Task[]) => ecartProgression(0, taches).calcule;

const tache = (id: string, status: Task["status"]): Task => ({
  id,
  companyId: "co-demo",
  organizationId: "org-demo",
  missionId: "m1",
  title: `Tâche ${id}`,
  status,
  priority: "medium",
  dueDate: "2026-02-01",
  assigneeId: null,
});

describe("P169 — la progression d'une mission ne contredit pas ses tâches en silence", () => {
  it("le défaut mesuré d'avant : 60 % déclarés, aucune tâche faite, rien ne le disait", () => {
    const db = seedDatabase();
    const m1 = db.missions.find((m) => m.id === "m1")!;
    const sesTaches = db.tasks.filter((t) => t.missionId === m1.id);
    expect(m1.progress).toBe(60);
    expect(calcule(sesTaches)).toBe(0);
    // Et c'est vrai des trois missions de la démonstration.
    for (const m of db.missions) {
      expect(ecartProgression(m.progress, db.tasks.filter((t) => t.missionId === m.id)).phrase).not.toBeNull();
    }
  });

  it("la progression des tâches est un pourcentage arrondi de tâches faites", () => {
    expect(calcule([])).toBeNull();
    expect(calcule([tache("a", "done")])).toBe(100);
    expect(calcule([tache("a", "todo")])).toBe(0);
    expect(calcule([tache("a", "done"), tache("b", "todo")])).toBe(50);
    expect(calcule([tache("a", "done"), tache("b", "todo"), tache("c", "todo")])).toBe(33);
    // Une tâche « en cours » n'est pas une tâche faite.
    expect(calcule([tache("a", "in_progress")])).toBe(0);
  });

  it("l'écart se nomme, il ne se corrige pas", () => {
    const ecart = ecartProgression(60, [tache("a", "todo")]);
    expect(ecart.calcule).toBe(0);
    expect(ecart.phrase).toBe("60 % déclaré · 0 % fait selon les tâches — l'écart est nommé, pas corrigé.");
  });

  it("sans écart, aucune phrase : on n'avertit pas pour rien", () => {
    expect(ecartProgression(100, [tache("a", "done")]).phrase).toBeNull();
    expect(ecartProgression(50, [tache("a", "done"), tache("b", "todo")]).phrase).toBeNull();
    expect(ecartProgression(0, [tache("a", "todo")]).phrase).toBeNull();
  });

  it("une mission sans tâche ne se compare à rien", () => {
    expect(ecartProgression(40, [])).toEqual({ calcule: null, phrase: null });
  });

  it("l'écran affiche l'écart sous la barre (garde de source)", () => {
    const page = lire("src/pages/Missions.tsx");
    expect(page).toContain("ecartProgression(m.progress, sesTaches, langue)");
    // P170 — l'écart porte désormais la cible du geste qui le résout.
    expect(page).toContain("{progression.phrase && progression.calcule !== null && (");
    expect(page).toContain('<p className="text-xs text-amber-700">{progression.phrase}</p>');
  });
});
