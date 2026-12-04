// ============================================================================
// FIMAAC — P173 : le statut d'une tâche se dit, et son changement se trace
//
// La coche existait dans la liste des tâches, et nulle part ailleurs : la liste
// dépliée d'une mission (P168) montrait ses tâches sans permettre de les
// terminer, alors que c'est là qu'on les lit. Et l'action qui écrivait le statut
// n'écrivait **aucune** trace : le journal d'audit, qui chaîne tous les autres
// gestes en français (P162), ignorait qu'une tâche avait été terminée.
//
// Règle posée ici : un statut qui change laisse une trace qui dit l'avant et
// l'après ; un statut inchangé ne trace rien. Aucune fonction de ce module
// n'écrit en base.
// ============================================================================
import type { Task } from "./types";

/** Les trois états d'une tâche, écrits comme l'écran les lit. */
export const TASK_STATUS_LABELS: Record<Task["status"], string> = {
  todo: "à faire",
  in_progress: "en cours",
  done: "terminée",
};

const STATUTS: Task["status"][] = ["todo", "in_progress", "done"];

/** Vrai seulement pour les trois états connus — `null`, `""` et `"fini"` sont refusés. */
export function estStatutTache(valeur: unknown): valeur is Task["status"] {
  return typeof valeur === "string" && (STATUTS as string[]).includes(valeur);
}

/**
 * Ce que fait la coche : terminer une tâche ouverte, rouvrir une tâche faite.
 * Une tâche « en cours » se termine — la coche ne la renvoie pas à « à faire ».
 */
export function basculerStatut(statut: Task["status"]): Task["status"] {
  return statut === "done" ? "todo" : "done";
}

/** La phrase que le journal gardera : le titre, l'avant, l'après. */
export function phraseStatutTache(titre: string, avant: Task["status"], apres: Task["status"]): string {
  return `Tâche « ${titre.trim() || "sans titre"} » : ${TASK_STATUS_LABELS[avant]} → ${TASK_STATUS_LABELS[apres]}.`;
}
