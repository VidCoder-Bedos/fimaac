import { beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { getDB, resetDB, attendreMutations } from "../store";
import { setMissionProgress } from "../actions";
import { bornerProgression, ecartProgression } from "../rattachementTache";

const lire = (p: string) => readFileSync(p, "utf8");

/** `mutate` est asynchrone (file d'écriture de `store.ts`) : on laisse le flush se faire. */
const flush = () => attendreMutations();

describe("P170 — la progression d'une mission se change d'un geste, borné", () => {
  it("la valeur reçue est bornée, jamais écrite telle quelle", () => {
    expect(bornerProgression(0)).toBe(0);
    expect(bornerProgression(60)).toBe(60);
    expect(bornerProgression(100)).toBe(100);
    expect(bornerProgression(120)).toBe(100);
    expect(bornerProgression(-5)).toBe(0);
    expect(bornerProgression(42.6)).toBe(43);
    // Ce qui n'est pas un nombre ne devient pas 0 : c'est `null`, donc un refus.
    expect(bornerProgression(null)).toBeNull();
    expect(bornerProgression(undefined)).toBeNull();
    expect(bornerProgression(Number.NaN)).toBeNull();
    expect(bornerProgression(Number.POSITIVE_INFINITY)).toBeNull();
  });
});

describe("P170 — le geste sur le dossier de démonstration", () => {
  beforeEach(() => {
    resetDB();
  });

  const trace = () => getDB().auditLogs.filter((l) => l.action === "MISSION_PROGRESS");

  it("le défaut mesuré d'avant : aucune action n'écrivait `progress`", () => {
    // La démonstration déclare 60 % pour une mission dont la tâche n'est pas faite,
    // et rien ne permettait de corriger le chiffre.
    const m1 = getDB().missions.find((m) => m.id === "m1")!;
    expect(m1.progress).toBe(60);
    expect(trace()).toHaveLength(0);
  });

  it("aligne la progression sur les tâches, en une écriture tracée", async () => {
    const avant = getDB().missions.find((m) => m.id === "m1")!.progress;
    const taches = getDB().tasks.filter((t) => t.missionId === "m1");
    const cible = ecartProgression(avant, taches).calcule!;
    expect(cible).toBe(0);

    expect(setMissionProgress("m1", cible).ok).toBe(true);
    await flush();

    expect(getDB().missions.find((m) => m.id === "m1")!.progress).toBe(0);
    const logs = trace();
    expect(logs).toHaveLength(1);
    expect(logs[0].entity).toBe("Mission");
    expect(logs[0].entityId).toBe("m1");
    expect(logs[0].after).toBe(`Progression ${avant} % → 0 %`);
    expect(logs[0].hash).toBeTruthy();
    // L'écart est nommé par la P169 : il a disparu.
    const apres = getDB().missions.find((m) => m.id === "m1")!.progress;
    expect(ecartProgression(apres, taches).phrase).toBeNull();
  });

  it("borne la valeur demandée au lieu d'écrire 120 %", async () => {
    expect(setMissionProgress("m2", 120).ok).toBe(true);
    await flush();
    expect(getDB().missions.find((m) => m.id === "m2")!.progress).toBe(100);
    expect(trace()[0].after).toBe("Progression 10 % → 100 %");
  });

  it("refuse une valeur illisible sans rien écrire", async () => {
    const refus = setMissionProgress("m1", Number.NaN);
    expect(refus.ok).toBe(false);
    expect(refus.error).toContain("Progression illisible");
    await flush();
    expect(getDB().missions.find((m) => m.id === "m1")!.progress).toBe(60);
    expect(trace()).toHaveLength(0);
  });

  it("refuse une mission inconnue par son nom", () => {
    const refus = setMissionProgress("m-inconnue", 50);
    expect(refus.ok).toBe(false);
    expect(refus.error).toContain("Mission inconnue");
  });

  it("ne trace rien quand la progression ne change pas", async () => {
    expect(setMissionProgress("m1", 60).ok).toBe(true); // déjà 60
    await flush();
    expect(trace()).toHaveLength(0);
  });

  it("l'écran offre le geste là où l'écart est nommé (gardes de source)", () => {
    const page = lire("src/pages/Missions.tsx");
    // Le bouton n'apparaît que si un écart existe **et** qu'il a une cible.
    expect(page).toContain("{progression.phrase && progression.calcule !== null && (");
    expect(page).toContain("onClick={() => setMissionProgress(m.id, progression.calcule!)}");
    expect(page).toContain('{tr("missions.aligner")} ({progression.calcule} %)');
  });
});
