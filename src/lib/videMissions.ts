/**
 * P117 — Missions et tâches : deux vides qui nomment, et des lignes qui portent
 * leur dossier.
 *
 * L'écran « Missions & tâches » affichait deux vides à deux mots (« Aucune
 * mission », « Aucune tâche ») et deux défauts de plus, mesurables :
 *
 *   1. l'organisation « plateforme » de la démo n'a **aucun dossier client** :
 *      le bouton « Mission » y ouvre une modale dont la liste de clients est
 *      vide, et « Créer » ne peut rien créer. Le vide ne le disait pas ;
 *   2. la modale « Tâche » de cet écran appelait `addTask(null, …)` : **toute**
 *      tâche créée ici était sans dossier, et sa ligne commençait par un
 *      séparateur orphelin (« · 12/03/2026 »). Même famille que la P107 (« une
 *      ligne de tiers porte un tiers ») : une ligne de tâche porte son dossier.
 *
 * Ici : deux raisons de vide (qui disent d'où vient la liste et quel geste la
 * remplit, ou que le geste est ailleurs), et un libellé de dossier qui ne rend
 * jamais ni la chaîne vide ni `undefined`.
 */

import type { Langue } from "./i18n";

interface RaisonVide {
  titre: string;
  description: string;
  /** Le libellé du bouton qui remplit la liste ; `null` quand le geste est ailleurs. */
  geste: string | null;
}

/**
 * Pourquoi la liste des missions est vide. Une mission appartient **toujours** à
 * un dossier client : sans dossier, il n'y a pas de geste possible ici, et la
 * phrase renvoie à l'écran où le dossier se crée.
 */
export function raisonVideMissions(dossiers: number, langue: Langue = "fr"): RaisonVide {
  const en = langue === "en";
  if (dossiers === 0) {
    return {
      titre: en ? "No client file" : "Aucun dossier client",
      description: en
        ? "A mission always belongs to a client: it carries its type (audit, year-end close, tax, payroll, advisory), its due date and its progress. Create a file in “Companies” first — the mission comes next."
        : "Une mission se rattache toujours à un client : elle porte son type (révision, clôture, fiscal, social, conseil), son échéance et son avancement. Créez d'abord un dossier dans « Entreprises » — la mission viendra ensuite.",
      geste: null,
    };
  }
  return {
    titre: en ? "No mission" : "Aucune mission",
    description: en
      ? "A mission follows a firm's work for a client, from “to do” to “done”, with its due date and its percentage of progress. It writes nothing in bookkeeping: it organises the work."
      : "Une mission suit un travail de cabinet pour un client, de « à faire » à « terminée », avec son échéance et son pourcentage d'avancement. Elle n'écrit rien en comptabilité : elle organise le travail.",
    geste: en ? "Create a mission" : "Créer une mission",
  };
}

/**
 * Pourquoi la liste des tâches est vide. Une tâche peut exister seule (elle
 * appartient alors au cabinet) ou détailler une mission : le vide le dit, selon
 * qu'il y a déjà des missions ou non.
 */
export function raisonVideTaches(missions: number, langue: Langue = "fr"): RaisonVide {
  const en = langue === "en";
  return {
    titre: en ? "No task" : "Aucune tâche",
    description: en
      ? missions > 0
        ? "A task splits the work into short gestures, with a priority and a due date; it can detail a mission or stay at firm level. Tick it here once it is done."
        : "A task is a short gesture of the firm — follow-up, missing document, check — with a priority and a due date. It can stay at firm level or attach to a file, and is ticked here."
      : missions > 0
        ? "Une tâche découpe le travail en gestes courts, avec une priorité et une échéance ; elle peut détailler une mission ou rester au niveau du cabinet. Cochez-la ici quand elle est faite."
        : "Une tâche est un geste court du cabinet — relance, pièce à réclamer, vérification — avec une priorité et une échéance. Elle peut rester au niveau du cabinet ou se rattacher à un dossier, et se coche ici.",
    geste: en ? "Create a task" : "Créer une tâche",
  };
}

/**
 * Le dossier d'une ligne, écrit sans trou : un identifiant absent n'est pas un
 * nom absent. Jamais `""`, jamais `undefined` — la ligne ne commence pas par
 * « · ».
 */
export function libelleDossier(companyId: string | null, nom: string | undefined, langue: Langue = "fr"): string {
  const en = langue === "en";
  if (!companyId) return en ? "No client file" : "Sans dossier client";
  return nom && nom.trim() ? nom : en ? "File not found" : "Dossier introuvable";
}
