// ============================================================================
// FIMAAC — Sélectionner des lignes, puis les traiter (P96)
//
// Le registre promet une « sélection de ligne » depuis le début ; le journal
// n'en avait aucune : les 20 pièces d'un import se validaient en 20 clics.
// Ici, tout ce qui décide *quoi* est sélectionné est pur et testable, pour que
// l'écran n'ait plus qu'à afficher :
//
//   · ce qu'on coche (une ligne, toute la page, rien) ;
//   · ce que la sélection **contient encore** (une écriture filtrée hors de la
//     vue ne doit jamais être traitée à l'aveugle) ;
//   · ce qu'elle pèse (nombre, débit, statuts), pour que la barre dise la
//     vérité au lieu d'un compteur nu.
// ============================================================================

/** Une écriture, réduite à ce que la sélection a besoin d'en savoir. */
interface LigneSelectionnable {
  id: string;
  status: string;
  /** Somme des débits de la pièce (montant lisible par un humain). */
  debit: number;
}

/** État de la case d'en-tête pour les lignes affichées. */
type EtatPage = "aucune" | "partielle" | "toutes";

/** Coche ou décoche une ligne. Retourne un nouvel ensemble (jamais de mutation). */
export function basculer(selection: ReadonlySet<string>, id: string): Set<string> {
  const suite = new Set(selection);
  if (suite.has(id)) suite.delete(id);
  else suite.add(id);
  return suite;
}

/**
 * Coche toutes les lignes d'une page, ou les décoche si elles le sont déjà :
 * la case d'en-tête ne fait jamais « tout cocher » deux fois de suite.
 */
export function basculerPage(selection: ReadonlySet<string>, ids: readonly string[]): Set<string> {
  const suite = new Set(selection);
  const toutes = ids.length > 0 && ids.every((id) => suite.has(id));
  for (const id of ids) {
    if (toutes) suite.delete(id);
    else suite.add(id);
  }
  return suite;
}

/** L'état de la case d'en-tête : aucune, partielle (indéterminée) ou toutes. */
export function etatPage(selection: ReadonlySet<string>, ids: readonly string[]): EtatPage {
  if (ids.length === 0) return "aucune";
  const cochees = ids.filter((id) => selection.has(id)).length;
  if (cochees === 0) return "aucune";
  return cochees === ids.length ? "toutes" : "partielle";
}

/**
 * Ce que la sélection peut réellement traiter : l'intersection avec les lignes
 * **affichées**, dans l'ordre de l'écran. Une ligne cochée puis filtrée n'est
 * pas traitée par surprise.
 */
export function selectionnables(selection: ReadonlySet<string>, idsAffiches: readonly string[]): string[] {
  return idsAffiches.filter((id) => selection.has(id));
}

/** Ce qu'il reste à cocher après une action sur `traitees`. */
export function retirerDeLaSelection(selection: ReadonlySet<string>, traitees: readonly string[]): Set<string> {
  const suite = new Set(selection);
  for (const id of traitees) suite.delete(id);
  return suite;
}

/** Résumé affiché par la barre de sélection : nombre, débit, statuts. */
interface ResumeSelection {
  total: number;
  debit: number;
  brouillons: number;
  validees: number;
  rejetees: number;
  /** Statuts autres (en revue, contrepassée…) : comptés, jamais fondus. */
  autres: number;
}

export function resumeSelection(
  selection: ReadonlySet<string>,
  lignes: readonly LigneSelectionnable[],
  idsAffiches: readonly string[],
): ResumeSelection {
  const retenues = new Set(selectionnables(selection, idsAffiches));
  const resume: ResumeSelection = { total: 0, debit: 0, brouillons: 0, validees: 0, rejetees: 0, autres: 0 };
  for (const l of lignes) {
    if (!retenues.has(l.id)) continue;
    resume.total += 1;
    resume.debit += l.debit;
    if (l.status === "draft") resume.brouillons += 1;
    else if (l.status === "validated") resume.validees += 1;
    else if (l.status === "rejected") resume.rejetees += 1;
    else resume.autres += 1;
  }
  return resume;
}

/**
 * Une action en lot : on n'envoie au moteur que les lignes qui peuvent changer
 * d'état, et on rapporte les refus **nommés** — un lot ne dit jamais « erreur »
 * sans dire laquelle.
 */
export function traiterEnLot(
  ids: readonly string[],
  cible: (id: string) => { ok: boolean; error?: string },
): { traitees: string[]; refus: { id: string; error: string }[] } {
  const traitees: string[] = [];
  const refus: { id: string; error: string }[] = [];
  for (const id of ids) {
    const r = cible(id);
    if (r.ok) traitees.push(id);
    else refus.push({ id, error: r.error ?? "Refus sans motif." });
  }
  return { traitees, refus };
}

/** Phrase de résultat, prête à afficher : « 17 validées · 3 refusées (…, …) ». */
export function phraseResultat(verbe: string, traitees: number, refus: { id: string; error: string }[], nommer: (id: string) => string): string {
  const base = `${traitees} ${verbe}`;
  if (refus.length === 0) return base;
  const details = refus.slice(0, 3).map((r) => `${nommer(r.id)} — ${r.error}`).join(" · ");
  const reste = refus.length > 3 ? ` · +${refus.length - 3} autre(s)` : "";
  return `${base} · ${refus.length} refusée(s) : ${details}${reste}`;
}
