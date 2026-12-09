/**
 * P198 — Un troisième écran, et les phrases qui venaient d'ailleurs.
 *
 * P196 et P197 avaient traduit les libellés **écrits dans l'écran**. Missions &
 * tâches a montré l'autre moitié du problème : ses phrases ne sont pas dans le
 * fichier, elles sortent de trois bibliothèques —
 *
 *   · `videMissions.ts`      — les deux vides (« Aucune mission », « Aucune tâche ») ;
 *   · `rattachementTache.ts` — le résumé des tâches, l'écart de progression, le retard ;
 *   · `statutTache.ts`       — les trois états d'une tâche (« à faire », « terminée »).
 *
 * Un écran traduit qui appelle une bibliothèque monolingue rend une phrase
 * française au milieu d'un écran anglais. Les trois fonctions prennent donc une
 * langue, avec le français pour défaut : aucun appelant existant ne change.
 *
 * Mesure avant : **43** phrases dans l'écran, **12** dans les trois
 * bibliothèques, et deux codes machine affichés tels quels — la priorité du
 * badge (« medium ») et le type de mission.
 */
import { readFileSync } from "node:fs";
import { globSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { CATALOGUE, LANGUES, t, texteur, type Cle } from "../i18n";
import { libelleDossier, raisonVideMissions, raisonVideTaches } from "../videMissions";
import { ecartProgression, phraseRetard, resumeTachesDeMission } from "../rattachementTache";
import { phraseStatutTache, libelleStatutTache } from "../statutTache";
import type { Task } from "../types";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");
const ecran = lire("src/pages/Missions.tsx");

/** Un commentaire n'est pas affiché ; une **valeur stockée** n'est pas une phrase. */
const sansCommentaires = ecran.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const VALEURS_STOCKEES = ["révision", "clôture"];
const sansValeurs = VALEURS_STOCKEES.reduce((s, v) => s.split(v).join(""), sansCommentaires);

const clefsDeLEcran = (Object.keys(CATALOGUE.fr) as Cle[]).filter((k) => k.startsWith("missions."));

const tache = (id: string, status: Task["status"], dueDate = "2026-12-31"): Task =>
  ({ id, status, dueDate, title: id } as Task);

describe("P198 > l'écran ne garde aucune phrase en dur", () => {
  it("aucun accent hors commentaire, hors valeur stockée", () => {
    const restes = [...sansValeurs.matchAll(/[À-ÿ]/g)].map((m) => {
      const ligne = sansValeurs.slice(0, m.index).split("\n").length;
      return `${ligne}: ${sansValeurs.slice(m.index - 30, m.index + 30)}`;
    });
    expect(restes, `phrases en dur :\n${restes.join("\n")}`).toEqual([]);
  });

  it("les phrases retirées ne reviennent pas, même sans accent", () => {
    const retirees = [
      "Missions & tâches",
      "Workflow du cabinet",
      "En cours",
      "Tâches ouvertes",
      "Tâches terminées",
      "Voir",
      "Masquer",
      "En retard",
      "Nouvelle mission",
      "Nouvelle tâche",
      "Titre",
      "Priorité",
      "Échéance",
      "Annuler",
      "Créer",
      "Basse",
      "Moyenne",
      "Haute",
      "— Aucune mission —",
      "Sans dossier client",
      "Dossier introuvable",
    ];
    const revenues = retirees.filter((p) => ecran.includes(`"${p}"`) || ecran.includes(`>${p}<`) || ecran.includes(`> ${p}<`));
    expect(revenues, `phrases revenues : ${revenues.join(" · ")}`).toEqual([]);
  });

  it("les codes machine ne s'affichent plus : priorité et type de mission ont une étiquette", () => {
    // Défaut mesuré : `<Badge …>{t.priority}</Badge>` affichait « medium ».
    expect(ecran).not.toContain("{t.priority}</Badge>");
    expect(ecran).toContain("const PRIORITE: Record<string, Cle>");
    expect(ecran).toContain("const TYPE_MISSION: Record<string, Cle>");
    // Un type inconnu reste lisible : il s'affiche tel qu'il est enregistré.
    expect(ecran).toContain("TYPE_MISSION[m.type] ? tr(TYPE_MISSION[m.type]) : m.type");
  });

  it("l'écran lit la langue du dossier et la passe aux bibliothèques", () => {
    expect(ecran).toContain("const langue = db.preferences.langue;");
    for (const appel of [
      "phraseRetard(tasks, aujourdhui, langue)",
      "raisonVideMissions(companies.length, langue)",
      "raisonVideTaches(missions.length, langue)",
      "resumeTachesDeMission(sesTaches, langue)",
      "ecartProgression(m.progress, sesTaches, langue)",
      "libelleDossier(m.companyId, c?.name, langue)",
      "libelleStatutTache(basculerStatut(t.status), langue)",
    ]) {
      expect(ecran, appel).toContain(appel);
    }
  });
});

describe("P198 > les phrases des bibliothèques se disent dans la langue du dossier", () => {
  it("le français reste le défaut : aucun appelant existant ne change", () => {
    expect(raisonVideMissions(0).titre).toBe("Aucun dossier client");
    expect(raisonVideMissions(2).geste).toBe("Créer une mission");
    expect(raisonVideTaches(0).titre).toBe("Aucune tâche");
    expect(libelleDossier(null, undefined)).toBe("Sans dossier client");
    expect(resumeTachesDeMission([]).phrase).toBe("Aucune tâche rattachée");
    expect(phraseRetard([tache("a", "todo", "2026-12-01")], "2026-12-03")).toBe("1 tâche en retard au 03/12/2026");
  });

  it("l'anglais dit la même chose, dans ses mots", () => {
    expect(raisonVideMissions(0, "en").titre).toBe("No client file");
    expect(raisonVideMissions(2, "en").geste).toBe("Create a mission");
    expect(raisonVideTaches(1, "en").description).toContain("it can detail a mission");
    expect(libelleDossier(null, undefined, "en")).toBe("No client file");
    expect(libelleDossier("co-1", undefined, "en")).toBe("File not found");
    expect(phraseRetard([tache("a", "todo", "2026-12-01")], "2026-12-03", "en")).toBe("1 task overdue as of 03/12/2026");
  });

  it("le résumé des tâches garde ses accords, dans les deux langues", () => {
    const taches = [tache("a", "done"), tache("b", "todo"), tache("c", "todo")];
    expect(resumeTachesDeMission(taches).phrase).toBe("3 tâches · 1 terminée · 2 à faire");
    expect(resumeTachesDeMission(taches, "en").phrase).toBe("3 tasks · 1 done · 2 to do");
    expect(resumeTachesDeMission([tache("a", "done")], "en").phrase).toBe("1 task, done");
    expect(resumeTachesDeMission([tache("a", "todo")]).phrase).toBe("1 tâche, à faire");
  });

  it("l'écart de progression est nommé dans la langue lue", () => {
    const taches = [tache("a", "done"), tache("b", "todo")];
    expect(ecartProgression(60, taches).phrase).toBe("60 % déclaré · 50 % fait selon les tâches — l'écart est nommé, pas corrigé.");
    expect(ecartProgression(60, taches, "en").phrase).toBe("60 % declared · 50 % done according to the tasks — the gap is named, not corrected.");
    // Un écart nul ne dit rien, dans les deux langues.
    expect(ecartProgression(50, taches, "en").phrase).toBeNull();
  });

  it("le statut d'une tâche se lit dans la langue, mais le journal garde son mot", () => {
    expect(libelleStatutTache("done")).toBe("terminée");
    expect(libelleStatutTache("done", "en")).toBe("done");
    expect(libelleStatutTache("in_progress", "en")).toBe("in progress");
    // La trace d'audit est écrite au moment du geste : elle ne change pas de langue (P195).
    expect(phraseStatutTache("Relancer", "todo", "done")).toBe("Tâche « Relancer » : à faire → terminée.");
    expect(lire("src/lib/statutTache.ts")).toContain('"sans titre"');
    // Le tableau français n'est plus exporté : le vocabulaire se lit par la fonction.
    expect(lire("src/lib/statutTache.ts")).toContain("const TASK_STATUS_LABELS: Record<Task[\"status\"], string> = {");
  });
});

describe("P198 > le catalogue des missions est complet et paritaire", () => {
  it("chaque clé existe dans les deux langues, non vide", () => {
    expect(clefsDeLEcran.length).toBeGreaterThanOrEqual(40);
    for (const cle of clefsDeLEcran) {
      for (const langue of LANGUES) {
        expect(CATALOGUE[langue][cle]?.trim(), `${cle} (${langue})`).toBeTruthy();
      }
    }
  });

  it("l'anglais n'est pas du français recopié", () => {
    const marquesFrancaises = /[éèêëàâçùûôîïœ]|\b(d'|l'|une|des|du|aux?|d'un|d'une)\b/i;
    const restes = clefsDeLEcran.filter((cle) => marquesFrancaises.test(CATALOGUE.en[cle]));
    expect(restes, `libellés anglais en français : ${restes.join(" · ")}`).toEqual([]);
  });

  it("aucune clé n'est morte, et l'écran n'invente aucune clé", () => {
    const citees = new Set([...ecran.matchAll(/"missions\.[A-Za-z0-9]+"/g)].map((m) => m[0].slice(1, -1)));
    expect([...citees].filter((c) => !clefsDeLEcran.includes(c as Cle))).toEqual([]);
    const inutilisees = clefsDeLEcran.filter((c) => !citees.has(c));
    expect(inutilisees, `clés jamais lues : ${inutilisees.join(", ")}`).toEqual([]);
  });

  it("les deux langues disent la même chose, chacune dans ses mots", () => {
    expect(texteur("en")("missions.titre")).toBe("Missions & tasks");
    expect(t("missions.typeCloture", "en")).toBe("year-end close");
    expect(t("missions.prioriteMoyenne", "en")).toBe("Medium");
    expect(t("missions.cabinet", "en")).toBe("— Firm (no file) —");
  });
});

describe("P198 > le thermomètre ne remonte pas", () => {
  it("le total des accents hors commentaires reste sous le plafond du lot", () => {
    /**
     * Un plafond qui ne baisse jamais ne sert à rien ; un plafond qui baisse à
     * chaque lot rend chaque oubli visible. Il se met à jour **à la baisse**
     * seulement — une hausse demande un motif écrit dans le prompt du lot.
     */
    // P199 — 2 603 : les étiquettes de statut quittent `ui.tsx` pour `libellesStatut.ts`.
    // P202 — 2 476 : `Operations.tsx` (quatre modules) passe au catalogue.
    // P203 — 2 380 : `Obligations.tsx` et les trois vides de `videObligations.ts`.
    // P204 — 2 265 : la page publique `Landing.tsx`.
    const PLAFOND = 2098;
    const compte = (rel: string) => {
      const src = lire(rel).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
      return [...src.matchAll(/[À-ÿ]/g)].length;
    };
    const fichiers = [...globSync("src/pages/*.tsx", { cwd: ROOT }), ...globSync("src/components/*.tsx", { cwd: ROOT })];
    const parFichier = fichiers.map((f) => [f, compte(f)] as const).sort((a, b) => b[1] - a[1]).filter(([, n]) => n > 0);
    const total = parFichier.reduce((s, [, n]) => s + n, 0);
    const detail = parFichier.slice(0, 8).map(([f, n]) => `${f}: ${n}`).join(" · ");
    expect(total, `reste ${total} accents (plafond ${PLAFOND}) — ${detail}`).toBeLessThanOrEqual(PLAFOND);
  });

  it("les écrans déjà traduits sont à zéro", () => {
    // `Operations.tsx` a son propre zéro (P202) : il porte deux **valeurs par
    // défaut** stockées (« Fournitures », « Lomé ») qu'un comptage brut verrait
    // comme du français. Le test du lot les retire nommément.
    for (const f of ["src/pages/Portal.tsx", "src/pages/Settings.tsx"]) {
      const src = lire(f).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
      expect([...src.matchAll(/[À-ÿ]/g)].length, f).toBe(0);
    }
  });
});
