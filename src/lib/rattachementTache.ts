/**
 * P127 — Une tâche se rattache à une mission, et seulement à la bonne.
 *
 * Défaut mesuré : la modale « Nouvelle tâche » ne proposait **aucune** mission, et
 * `addTask` écrivait `missionId: null` en dur. Une mission ne pouvait donc jamais
 * montrer ses tâches, et une tâche ne savait pas d'où elle venait — le champ
 * existait dans le modèle depuis le début, sans une seule écriture.
 *
 * La règle ajoutée ici est celle qui manquait : **on ne rattache pas une tâche à
 * une mission d'un autre dossier**. Une mission porte un client ; si le dossier
 * de la tâche change, le rattachement incompatible tombe plutôt que de mentir.
 */

import type { Mission, Task } from "./types";
import type { Langue } from "./i18n";

/** Les missions d'un dossier. Une tâche de cabinet (`""`) n'en a aucune. */
export function missionsDuDossier(missions: readonly Mission[], companyId: string): Mission[] {
  if (!companyId) return [];
  return missions.filter((m) => m.companyId === companyId);
}

/**
 * La mission réellement utilisable pour une tâche de ce dossier : celle demandée
 * si elle existe **et** appartient au dossier, sinon `null` (jamais un identifiant
 * orphelin, jamais une mission d'un autre client).
 */
export function missionCompatible(missionId: string, missions: readonly Mission[], companyId: string): string | null {
  if (!missionId || !companyId) return null;
  const trouvee = missions.find((m) => m.id === missionId);
  return trouvee && trouvee.companyId === companyId ? trouvee.id : null;
}

/** La mission d'un rattachement, ou `null` s'il est vide ou orphelin. */
export function missionDeTache(missionId: string | null, missions: readonly Mission[]): Mission | null {
  if (!missionId) return null;
  return missions.find((m) => m.id === missionId) ?? null;
}

/** Les tâches d'une mission, dans l'ordre où elles sont reçues. */
export function tachesDeMission(tasks: readonly Task[], missionId: string): Task[] {
  if (!missionId) return [];
  return tasks.filter((t) => t.missionId === missionId);
}

/**
 * P167 — le rattachement se vérifie aussi **après coup**.
 *
 * Défaut mesuré : `addTask` écrivait `missionId` (P127) et les trois tâches de la
 * démonstration en portent une — mais **aucune action ne permettait de la
 * changer**. Une tâche créée sans mission restait sans mission pour toujours ;
 * une tâche rattachée au mauvais dossier ne pouvait pas être détachée sans la
 * supprimer. Le champ était écrit une fois, à la création, et jamais relu.
 *
 * Ici la règle est la même qu'à la création (P127), appliquée au geste inverse
 * et au changement : on ne rattache pas une tâche à la mission d'un autre
 * dossier, et on peut toujours **détacher**.
 */
type ResultatRattachement = { ok: true; missionId: string | null } | { ok: false; error: string };

export function verifierRattachementTache(
  tache: Pick<Task, "companyId">,
  missions: readonly Mission[],
  missionId: string | null,
): ResultatRattachement {
  // Détacher est toujours permis : c'est le geste qui répare.
  if (missionId === null || missionId === "") return { ok: true, missionId: null };
  if (!tache.companyId) {
    return { ok: false, error: "Une tâche de cabinet n'a pas de mission de dossier : choisissez d'abord son dossier." };
  }
  const mission = missions.find((m) => m.id === missionId);
  if (!mission) return { ok: false, error: `Mission inconnue : ${missionId}.` };
  if (mission.companyId !== tache.companyId) {
    return { ok: false, error: `La mission « ${mission.title} » n'appartient pas au dossier de la tâche.` };
  }
  return { ok: true, missionId: mission.id };
}

/** La phrase d'audit d'un rattachement : ce qui a changé, en clair. */
export function texteRattachement(mission: Mission | null): string {
  return mission ? `Tâche rattachée à la mission « ${mission.title} »` : "Tâche détachée de sa mission";
}

/**
 * P168 — une mission qui annonce « 3 tâche(s) » doit pouvoir les montrer.
 *
 * Défaut mesuré : la carte d'une mission affichait le **compte** de ses tâches
 * (`tachesDeMission(taches, m.id).length`), et rien ne permettait de les ouvrir.
 * `tachesDeMission` existait depuis la P127 et n'était lue que pour ce nombre :
 * pour savoir *lesquelles*, il fallait descendre dans la liste des tâches et
 * recouper à la main le nom de la mission dans chaque ligne.
 *
 * Ce résumé-ci ne calcule rien du dossier : il dit ce que la liste contient,
 * avec l'accord français qui convient.
 */
export function resumeTachesDeMission(
  taches: readonly Task[],
  langue: Langue = "fr",
): { totales: number; faites: number; phrase: string } {
  const totales = taches.length;
  const faites = taches.filter((t) => t.status === "done").length;
  const en = langue === "en";
  if (totales === 0) return { totales, faites, phrase: en ? "No task attached" : "Aucune tâche rattachée" };
  if (totales === 1) {
    return { totales, faites, phrase: en ? (faites === 1 ? "1 task, done" : "1 task, to do") : faites === 1 ? "1 tâche, terminée" : "1 tâche, à faire" };
  }
  const morceaux = [en ? `${totales} tasks` : `${totales} tâches`];
  if (faites > 0) morceaux.push(en ? `${faites} done` : `${faites} terminée${faites > 1 ? "s" : ""}`);
  const restantes = totales - faites;
  if (restantes > 0) morceaux.push(en ? `${restantes} to do` : `${restantes} à faire`);
  return { totales, faites, phrase: morceaux.join(" · ") };
}

/**
 * P169 — la progression d'une mission ne contredit pas ses tâches en silence.
 *
 * Défaut mesuré : `progress` est **saisi à la main** (aucun geste ne le
 * recalcule), et la carte d'une mission affichait donc « 60 % » à côté d'une
 * tâche qui n'était pas faite. Sur la démonstration, les trois missions
 * déclarent 60 %, 10 % et 40 % et **aucune** de leurs tâches n'est terminée : les
 * deux nombres se contredisaient sans que rien ne le dise.
 *
 * On ne corrige pas — une progression peut légitimement avancer sur une tâche en
 * cours — mais on **nomme** l'écart, comme pour la balance âgée (P140). Un
 * chiffre qui peut mentir sans être repris est pire qu'un chiffre absent.
 */
function progressionDesTaches(taches: readonly Task[]): number | null {
  if (taches.length === 0) return null;
  const faites = taches.filter((t) => t.status === "done").length;
  return Math.round((faites / taches.length) * 100);
}

export function ecartProgression(
  declare: number,
  taches: readonly Task[],
  langue: Langue = "fr",
): { calcule: number | null; phrase: string | null } {
  const calcule = progressionDesTaches(taches);
  // Sans tâche, il n'y a rien à comparer : la progression déclarée reste seule.
  if (calcule === null) return { calcule, phrase: null };
  if (Math.abs(declare - calcule) < 1) return { calcule, phrase: null };
  return {
    calcule,
    phrase: langue === "en"
      ? `${declare} % declared · ${calcule} % done according to the tasks — the gap is named, not corrected.`
      : `${declare} % déclaré · ${calcule} % fait selon les tâches — l'écart est nommé, pas corrigé.`,
  };
}

/**
 * P170 — une progression se borne, et le geste existe enfin.
 *
 * La P169 nommait l'écart entre la progression déclarée et les tâches faites,
 * sans donner le moyen de le résoudre : `progress` n'était écrit par **aucune**
 * action. Ici on borne la valeur reçue (jamais 120 %, jamais -5 %, jamais un
 * décimal) — `null` quand elle n'est pas un nombre, pour que l'appelant refuse
 * au lieu d'écrire `NaN`.
 */
export function bornerProgression(valeur: number | null | undefined): number | null {
  if (typeof valeur !== "number" || !Number.isFinite(valeur)) return null;
  return Math.min(100, Math.max(0, Math.round(valeur)));
}

/**
 * P171 — une tâche en retard se voit.
 *
 * Défaut mesuré : les trois tâches de la démonstration sont échues (20 février,
 * 30 mars et 18 février 2026) et aucune n'est terminée ; rien, à l'écran, ne le
 * disait — ni badge, ni compteur, ni ordre. Une échéance qui a passé sans un mot
 * est une échéance décorative.
 *
 * Le retard se juge sur la **date** (aujourd'hui est passé, paramètre) :
 * une tâche faite n'est jamais en retard, une tâche sans échéance non plus, et
 * le jour même de l'échéance n'est pas encore un retard.
 */
export function tacheEnRetard(tache: Pick<Task, "dueDate" | "status">, aujourdhui: string): boolean {
  if (tache.status === "done") return false;
  if (!tache.dueDate) return false;
  return tache.dueDate < aujourdhui;
}

function tachesEnRetard(taches: readonly Task[], aujourdhui: string): Task[] {
  return taches.filter((t) => tacheEnRetard(t, aujourdhui));
}

/** Le jour en clair, sans dépendre d'un formatage de fuseau : `2026-12-03` → `03/12/2026`. */
function jourEnClair(jour: string): string {
  const [a, m, j] = jour.split("-");
  return a && m && j ? `${j}/${m}/${a}` : jour;
}

export function phraseRetard(taches: readonly Task[], aujourdhui: string, langue: Langue = "fr"): string | null {
  const retard = tachesEnRetard(taches, aujourdhui).length;
  if (retard === 0) return null;
  if (langue === "en") return `${retard} ${retard > 1 ? "tasks" : "task"} overdue as of ${jourEnClair(aujourdhui)}`;
  return `${retard} tâche${retard > 1 ? "s" : ""} en retard au ${jourEnClair(aujourdhui)}`;
}
