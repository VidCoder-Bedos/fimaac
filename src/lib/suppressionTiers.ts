// ============================================================================
// FIMAAC — P139 : une fiche tiers qui porte des écritures ne s'efface pas
//
// `deleteThirdParty` ne faisait qu'une chose : retirer la fiche du tableau. Sur
// la démo, mesuré : supprimer `CLI001` laissait **10 lignes** pointant vers un
// tiers inexistant — la balance âgée les perdait, le FEC perdait leur
// `CompAuxNum`, l'écran « Tiers incohérents » affichait soudain « tiers inconnu
// du dossier » — et **aucune trace d'audit** n'était écrite (2 → 2).
//
// La règle posée ici : **on ne peut pas effacer ce qu'on ne peut pas détacher**.
// Une fiche utilisée refuse la suppression en nommant ses écritures et le geste
// qui la libérerait ; une fiche libre se supprime, et le journal le dit.
// Aucune fonction de ce module n'écrit en base.
// ============================================================================
import type { JournalEntry, ThirdParty } from "./types";

/** Une fiche réduite à ce qu'un refus a besoin d'en dire. */
interface TiersIdentifie {
  id: string;
  code: string;
  name: string;
}

interface RefusSuppression {
  id: string;
  code: string;
  name: string;
  motif: string;
}

interface PlanSuppression {
  /** Identifiants réellement supprimables, dans l'ordre demandé. */
  supprimables: string[];
  /** Ce qui ne part pas, avec la raison écrite. */
  refus: RefusSuppression[];
}

/** Numéros d'écriture (uniques, dans l'ordre du journal) qui portent ce tiers. */
export function ecrituresDuTiers(entries: readonly JournalEntry[], tierId: string): string[] {
  const vus: string[] = [];
  for (const e of entries) {
    if (vus.includes(e.number)) continue;
    if (e.lines.some((l) => l.thirdPartyId === tierId)) vus.push(e.number);
  }
  return vus;
}

/**
 * Pourquoi une fiche ne peut pas partir — ou `null` si elle le peut.
 *
 * Le motif ne dit pas seulement « impossible » : il donne le compte des pièces,
 * le nombre de lignes et le chemin de réparation (le détachement ligne à ligne
 * existe depuis la P93).
 */
export function motifRefusSuppression(
  entries: readonly JournalEntry[],
  tiers: readonly ThirdParty[],
  tierId: string,
): string | null {
  if (!tiers.some((t) => t.id === tierId)) return "fiche introuvable dans le dossier (déjà supprimée ?).";
  const ecritures = ecrituresDuTiers(entries, tierId);
  if (ecritures.length === 0) return null;
  const fiche = tiers.find((t) => t.id === tierId);
  const lignes = entries.reduce((s, e) => s + e.lines.filter((l) => l.thirdPartyId === tierId).length, 0);
  const liste = ecritures.slice(0, 3).join(", ");
  return `${fiche?.code ?? tierId} : ${ecritures.length} écriture(s) sur ${lignes} ligne(s) portent ce tiers (${liste}${ecritures.length > 3 ? ` et ${ecritures.length - 3} autre(s)` : ""}) — détachez-les dans Tiers › Lignes incohérentes, ou gardez la fiche.`;
}

/**
 * Ce qu'un lot peut réellement supprimer.
 *
 * L'ordre demandé est conservé : un lot ne réordonne pas ce que l'utilisateur a
 * coché. Une fiche déjà absente est un refus nommé, pas un silence.
 */
export function planifierSuppression(
  tiers: readonly ThirdParty[],
  entries: readonly JournalEntry[],
  ids: readonly string[],
): PlanSuppression {
  const plan: PlanSuppression = { supprimables: [], refus: [] };
  for (const id of new Set(ids)) {
    const fiche: TiersIdentifie | undefined = tiers.find((t) => t.id === id);
    const motif = motifRefusSuppression(entries, tiers, id);
    if (motif) {
      plan.refus.push({ id, code: fiche?.code ?? "—", name: fiche?.name ?? "fiche inconnue", motif });
      continue;
    }
    plan.supprimables.push(id);
  }
  return plan;
}
