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
