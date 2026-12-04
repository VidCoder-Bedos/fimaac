// ============================================================================
// FIMAAC — P183 : l'historique d'un code de lettrage se lit là où on le délettre
//
// Reste nommé par la P176 : « l'historique d'un code à l'écran ». L'écran de
// lettrage montrait un code, ses lignes et son solde — jamais son passé. Un code
// repris après délettrage ressemblait donc à un lettrage neuf, et le motif exigé
// par la P176 ne se relisait que dans le journal d'audit, en texte brut.
//
// Ici la lecture : les traces `LETTER` et `UNLETTER` d'un code, dans l'ordre du
// temps, avec leur jour, leur nombre de lignes et leur motif. Aucune écriture.
// ============================================================================
import { jourDe } from "./fecDates";
import { motifTrace, nombreLignesTrace } from "./lettrageTrace";
import type { AuditLog } from "./types";

type GesteLettrage = "lettrage" | "delettrage";

interface EvenementLettrage {
  code: string;
  geste: GesteLettrage;
  /** AAAA-MM-JJ, ou "" quand la trace n'est pas datable. */
  jour: string;
  lignes: number;
  /** Uniquement pour un délettrage (P176). */
  motif?: string;
}

const GESTE: Record<string, GesteLettrage> = { LETTER: "lettrage", UNLETTER: "delettrage" };

/** Les événements d'un code, **du plus récent au plus ancien**. */
function historiqueDuCode(logs: AuditLog[], code: string): EvenementLettrage[] {
  const cible = String(code ?? "").trim();
  if (!cible) return [];
  const out: EvenementLettrage[] = [];
  for (const log of logs) {
    const geste = GESTE[log.action];
    if (!geste) continue;
    // `entityId` porte le code (P138) ; on retombe sur la tête de la trace pour
    // les journaux où la clé aurait été écrite autrement.
    const duCode = String(log.entityId ?? "") === cible;
    if (!duCode) continue;
    const motif = geste === "delettrage" ? motifTrace(log.after) ?? undefined : undefined;
    const evenement: EvenementLettrage = {
      code: cible,
      geste,
      jour: jourDe(log.createdAt),
      lignes: nombreLignesTrace(log),
      ...(motif ? { motif } : {}),
    };
    out.push(evenement);
  }
  return out.sort((a, b) => (b.jour || "").localeCompare(a.jour || ""));
}

/** Tous les codes présents dans les traces, avec leur historique. */
export function historiqueParCode(logs: AuditLog[]): Map<string, EvenementLettrage[]> {
  const codes = new Set<string>();
  for (const log of logs) {
    if (GESTE[log.action] && log.entityId) codes.add(String(log.entityId));
  }
  const out = new Map<string, EvenementLettrage[]>();
  for (const code of [...codes].sort()) out.set(code, historiqueDuCode(logs, code));
  return out;
}

/** Combien de fois ce code a servi (lettrages, hors délettrages). */
export function reprisesDuCode(logs: AuditLog[], code: string): number {
  return historiqueDuCode(logs, code).filter((e) => e.geste === "lettrage").length;
}

/**
 * Un code qui a déjà servi, délettré puis relevé, n'est pas un lettrage neuf :
 * l'écran doit le dire avant qu'on le délettre à nouveau.
 */
export function phraseCodeRepris(logs: AuditLog[], code: string): string | null {
  const reprises = reprisesDuCode(logs, code);
  if (reprises <= 1) return null;
  return `Ce code a déjà servi ${reprises} fois : son historique dit chaque lettrage et chaque délettrage.`;
}

/** « 12/03/2026 · lettrage de 2 ligne(s) » — la ligne que l'écran affiche. */
export function phraseEvenement(e: EvenementLettrage): string {
  const quand = e.jour ? e.jour.split("-").reverse().join("/") : "date inconnue";
  const lignes = `${e.lignes} ligne${e.lignes > 1 ? "s" : ""}`;
  const verbe = e.geste === "lettrage" ? "lettrage" : "délettrage";
  const tete = `${quand} · ${verbe} de ${lignes}`;
  return e.motif ? `${tete} — motif : ${e.motif}` : tete;
}
