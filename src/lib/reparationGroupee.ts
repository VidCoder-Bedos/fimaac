// ============================================================================
// FIMAAC — Réparer plusieurs groupes de tiers d'un coup (P101)
//
// La réparation des rattachements incohérents existe à trois échelles : la ligne
// (P93), le couple (compte, tiers fautif) (P96), le compte entier (P95). Dans un
// dossier repris, il reste des dizaines de groupes : les réparer un par un, avec
// un choix de tiers à chaque fois, n'est pas fait — donc la faute reste.
//
// Ce module ne répare rien lui-même : il décide **ce qui peut l'être ensemble**.
//   · l'unité est le couple (compte, tiers fautif), seule unité que le moteur
//     sait réparer sans toucher une ligne saine ;
//   · un tiers de remplacement ne vaut que s'il est éligible pour **tous** les
//     comptes sélectionnés — sinon on réparerait un compte client avec un
//     fournisseur ;
//   · chaque refus est nommé avec son motif, jamais fondu dans un « OK ».
// ============================================================================

/** Un groupe réparable : un compte et le tiers posé à tort sur ses lignes. */
export interface GroupeFautif {
  accountId: string;
  tierId: string;
  tierCode: string;
  tierName: string;
  lignes: number;
}

/** Critère minimal d'éligibilité : ce que le sélecteur de tiers doit savoir. */
interface TiersEligible {
  id: string;
}

export const cleGroupe = (accountId: string, tierId: string): string => `${accountId}|${tierId}`;

/** Coche ou décoche un groupe. Retourne un nouvel ensemble (pas de mutation). */
export function basculerGroupe(selection: ReadonlySet<string>, cle: string): Set<string> {
  const suite = new Set(selection);
  if (suite.has(cle)) suite.delete(cle);
  else suite.add(cle);
  return suite;
}

/** Coche tous les groupes, ou les décoche si tous le sont déjà. */
export function basculerTousLesGroupes(selection: ReadonlySet<string>, groupes: readonly GroupeFautif[]): Set<string> {
  const cles = groupes.map((g) => cleGroupe(g.accountId, g.tierId));
  const tous = cles.length > 0 && cles.every((c) => selection.has(c));
  const suite = new Set(selection);
  for (const c of cles) {
    if (tous) suite.delete(c);
    else suite.add(c);
  }
  return suite;
}

/** Les groupes effectivement cochés, dans l'ordre de l'écran. */
export function groupesSelectionnes(groupes: readonly GroupeFautif[], selection: ReadonlySet<string>): GroupeFautif[] {
  return groupes.filter((g) => selection.has(cleGroupe(g.accountId, g.tierId)));
}

/** Ce que la barre de sélection annonce : nombre de groupes et de lignes. */
export function resumeGroupes(groupes: readonly GroupeFautif[], selection: ReadonlySet<string>): { groupes: number; lignes: number } {
  const retenus = groupesSelectionnes(groupes, selection);
  return { groupes: retenus.length, lignes: retenus.reduce((s, g) => s + g.lignes, 0) };
}

/**
 * Les tiers qui conviennent à **tous** les comptes sélectionnés. Une liste
 * proposée pour un seul compte ferait réparer l'autre à tort.
 */
export function tiersCommuns(
  selection: readonly GroupeFautif[],
  eligiblesDe: (accountId: string) => readonly TiersEligible[],
): string[] {
  if (selection.length === 0) return [];
  const comptes = [...new Set(selection.map((g) => g.accountId))];
  let communs: string[] | null = null;
  for (const compte of comptes) {
    const ids = eligiblesDe(compte).map((t) => t.id);
    communs = communs === null ? ids : communs.filter((id) => ids.includes(id));
  }
  return communs ?? [];
}

interface BilanReparation {
  /** Groupes réparés, avec le nombre de lignes effectivement traitées. */
  faites: { cle: string; accountId: string; tierId: string; lignes: number }[];
  /** Groupes refusés, avec le motif rendu par le moteur. */
  refusees: { cle: string; accountId: string; tierId: string; motif: string }[];
  /** Lignes effectivement traitées (jamais un total théorique). */
  lignes: number;
  /** Phrase prête à afficher. */
  phrase: string;
}

/**
 * Enchaîne la réparation des groupes sélectionnés. `reparer` est le même geste
 * unitaire que le bouton d'un groupe : `(accountId, depuisTierId, tierId | null)`.
 * Aucune règle n'est réécrite ici, seulement l'enchaînement et le compte rendu.
 */
export function reparerLaSelection(
  groupes: readonly GroupeFautif[],
  selection: ReadonlySet<string>,
  tierId: string | null,
  reparer: (accountId: string, depuisTierId: string, versTierId: string | null) => { ok: boolean; error?: string; count?: number },
): BilanReparation {
  const retenus = groupesSelectionnes(groupes, selection);
  const faites: BilanReparation["faites"] = [];
  const refusees: BilanReparation["refusees"] = [];
  let lignes = 0;

  for (const g of retenus) {
    const cle = cleGroupe(g.accountId, g.tierId);
    const r = reparer(g.accountId, g.tierId, tierId);
    if (r.ok) {
      const n = typeof r.count === "number" ? r.count : g.lignes;
      faites.push({ cle, accountId: g.accountId, tierId: tierId ?? g.tierId, lignes: n });
      lignes += n;
    } else {
      refusees.push({ cle, accountId: g.accountId, tierId: g.tierId, motif: r.error ?? "Refus sans motif." });
    }
  }

  const verbe = tierId ? "réparé(s)" : "détaché(s)";
  const base = `${faites.length} groupe(s) ${verbe} · ${lignes} ligne(s)`;
  const phrase = refusees.length === 0
    ? base
    : `${base} · ${refusees.length} refusé(s) : ${refusees.slice(0, 3).map((r) => `${r.accountId}/${r.tierId} — ${r.motif}`).join(" · ")}${refusees.length > 3 ? ` · +${refusees.length - 3} autre(s)` : ""}`;

  return { faites, refusees, lignes, phrase };
}
