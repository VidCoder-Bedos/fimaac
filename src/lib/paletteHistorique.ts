// ============================================================================
// FIMAAC — Les dernières commandes de la palette (P95)
//
// Le registre promet un « historique des dernières commandes ». Sans lui, la
// palette recommence à zéro à chaque ouverture : l'utilisateur qui lance trois
// fois les contrôles de cohérence dans l'heure les re-cherche trois fois.
//
// Ici, tout est pur (liste → liste, chaîne → liste) : le stockage local n'est
// qu'un appelant, et une valeur corrompue ne casse pas la palette — elle est
// simplement ignorée. Aucune commande inconnue n'est réaffichée : un identifiant
// qui n'existe plus (écran retiré, lien renommé) disparaît de lui-même.
// ============================================================================

/** Clé de stockage local ; versionnée pour pouvoir repartir de zéro. */
export const CLE_RECENTS = "fimaac.palette.recents.v1";

/** Cinq, comme les plafonds de section de la palette (P19). */
const PLAFOND_RECENTS = 5;

/**
 * Ajoute une commande en tête, sans doublon, en gardant au plus `plafond`.
 * Relancer une commande la remonte : c'est l'ordre d'usage, pas d'apparition.
 */
export function ajouterRecente(recents: readonly string[], id: string, plafond = PLAFOND_RECENTS): string[] {
  if (!id) return [...recents];
  const suite = [id, ...recents.filter((x) => x !== id)];
  return suite.slice(0, Math.max(plafond, 1));
}

/**
 * Relit l'historique stocké, en ne gardant que les identifiants encore connus.
 * Tolérant : `null`, JSON invalide, tableau de non-chaînes → liste vide ou filtrée.
 */
export function lireRecentes(brut: string | null, connus: readonly string[], plafond = PLAFOND_RECENTS): string[] {
  if (!brut) return [];
  let valeur: unknown;
  try {
    valeur = JSON.parse(brut);
  } catch {
    return [];
  }
  if (!Array.isArray(valeur)) return [];
  const autorises = new Set(connus);
  const out: string[] = [];
  for (const v of valeur) {
    if (typeof v !== "string" || !autorises.has(v) || out.includes(v)) continue;
    out.push(v);
    if (out.length >= plafond) break;
  }
  return out;
}

/** Sérialise pour le stockage local — le format est celui que `lireRecentes` relit. */
export function serialiserRecentes(recents: readonly string[]): string {
  return JSON.stringify(recents.slice(0, PLAFOND_RECENTS));
}

/**
 * Les commandes de l'historique, dans l'ordre, résolues contre le catalogue
 * courant. Les identifiants orphelins sont sautés (ils ne s'affichent pas vides).
 */
export function commandesRecentes<T extends { id: string }>(recents: readonly string[], catalogue: readonly T[]): T[] {
  const parId = new Map(catalogue.map((c) => [c.id, c]));
  const out: T[] = [];
  for (const id of recents) {
    const c = parId.get(id);
    if (c && !out.includes(c)) out.push(c);
  }
  return out;
}
