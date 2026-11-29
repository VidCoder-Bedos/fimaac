// ============================================================================
// FIMAAC — P62 : les dates du FEC se lisent, elles ne se devinent pas
//
// Le FEC porte deux colonnes de dates qui ne sont pas des dates comptables :
// ValidDate (validation de l'écriture) et DateLet (lettrage). L'export les
// remplissait mal : ValidDate recevait `updatedAt` — la **dernière
// modification** — et DateLet restait toujours vide, sans distinguer « rien à
// dater » de « je ne sais pas dater ».
//
// Règle posée ici :
//   1. `JournalEntry.validatedAt` ( écrit au geste de validation ) fait foi ;
//   2. à défaut, la trace d'audit fait foi — elle est horodatée et chaînée ;
//   3. sans trace, la date reste **vide** : on ne date pas ce qu'on ignore.
// Aucune fonction de ce module n'écrit en base.
// ============================================================================
import type { AuditLog, JournalEntry } from "./types";

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Ramène une date ISO ou un horodatage complet au jour AAAA-MM-JJ, sinon "". */
export function jourDe(value: unknown): string {
  const s = String(value ?? "").slice(0, 10);
  return ISO_DAY.test(s) ? s : "";
}

export interface ValidationDateResolution {
  /** entryId → AAAA-MM-JJ de la validation retenue. */
  dates: Map<string, string>;
  /** Écritures validées dont aucune trace ne permet de dater la validation. */
  sansTrace: string[];
}

/**
 * Une trace de validation est un log d'audit sur l'écriture qui dit, d'une
 * manière ou d'une autre, que l'écriture est validée :
 *   - `ENTRY_STATUS` dont le détail finit par « → validated » ;
 *   - `VALIDATE_ENTRY` (validation à la création ou via l'éditeur) ;
 *   - `COUNTER_ENTRY` (une contrepassation naît validée).
 */
export function estTraceDeValidation(log: AuditLog): boolean {
  if (log.entity !== "JournalEntry") return false;
  if (log.action === "VALIDATE_ENTRY" || log.action === "COUNTER_ENTRY") return true;
  if (log.action === "ENTRY_STATUS") return /→\s*validated\s*$/.test(String(log.after ?? "").trim());
  return false;
}

/**
 * Date de validation de chaque écriture retenue.
 *
 * Une écriture peut avoir été validée plusieurs fois (validation, rejet,
 * re-validation) : la trace la plus **récente** est celle qui vaut. Le champ
 * `validatedAt` est préféré à l'audit ; l'audit est le recours de l'historique.
 */
export function resolveValidationDates(
  entries: Pick<JournalEntry, "id" | "validatedAt" | "status">[],
  logs: AuditLog[],
): ValidationDateResolution {
  const parEcriture = new Map<string, string>();
  for (const log of logs) {
    if (!estTraceDeValidation(log)) continue;
    const jour = jourDe(log.createdAt);
    if (!jour) continue;
    const dedans = parEcriture.get(log.entityId);
    // Les logs arrivent souvent du plus récent au plus ancien : on garde la
    // date la plus tardive, quel que soit l'ordre du tableau.
    if (!dedans || jour > dedans) parEcriture.set(log.entityId, jour);
  }

  const dates = new Map<string, string>();
  const sansTrace: string[] = [];
  for (const e of entries) {
    const propre = jourDe(e.validatedAt);
    const deduit = parEcriture.get(e.id);
    if (propre) dates.set(e.id, propre);
    else if (deduit) dates.set(e.id, deduit);
    else if (e.status === "validated") sansTrace.push(e.id);
  }
  return { dates, sansTrace };
}

export interface LetteringDateResolution {
  /** Code de lettrage → AAAA-MM-JJ, seulement quand la trace est unique. */
  dates: Map<string, string>;
  /** Codes tracés plusieurs fois : la date ne peut être attribuée sans mentir. */
  codesAmbigus: string[];
}

/**
 * Date de lettrage par code.
 *
 * L'audit de lettrage (`LETTER`) porte sur un **code**, pas sur des lignes :
 * « N ligne(s) lettrées : A ». Un code dont la trace est unique dans le dossier
 * date toutes les lignes qui le portent. Un code tracé plusieurs fois (réemploi
 * entre comptes, historique) ne date rien : le code part, la date reste vide.
 */
export function resolveLetteringDates(logs: AuditLog[]): LetteringDateResolution {
  const parCode = new Map<string, string[]>();
  for (const log of logs) {
    if (log.action !== "LETTER") continue;
    const code = String(log.entityId ?? "").trim();
    const jour = jourDe(log.createdAt);
    if (!code || !jour) continue;
    parCode.set(code, [...(parCode.get(code) ?? []), jour]);
  }
  const dates = new Map<string, string>();
  const codesAmbigus: string[] = [];
  for (const [code, jours] of parCode) {
    // Une seule trace = une seule attribution possible. Deux traces, même le
    // même jour, ne disent pas lesquelles des lignes portent chacune.
    if (jours.length === 1) dates.set(code, jours[0]);
    else codesAmbigus.push(code);
  }
  codesAmbigus.sort();
  return { dates, codesAmbigus };
}
