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
