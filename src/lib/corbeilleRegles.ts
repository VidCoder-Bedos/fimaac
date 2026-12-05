// ============================================================================
// FIMAAC — P189 : une version retirée se range, elle ne s'évapore pas
//
// La P185 a appris à retirer une version du registre avec son motif. Le retrait
// effaçait la ligne : le motif survivait au journal, la version elle-même non.
// Une règle retirée par erreur ne se remettait qu'à la main — taux, base, date,
// source, paramètres — et rien ne disait ce qui avait été retiré, quand, ni par
// qui. Mesuré avant ce lot : `db.taxRules` perdait la version, `auditLogs`
// gardait « … retirée — motif : … », et aucune fonction ne savait la remettre.
//
// Règle posée ici : **ce qui a été retiré reste lisible, et se restaure là où il
// a été retiré**. La restauration dit son motif et refuse de recréer un
// chevauchement de dates. Aucune fonction de ce module n'écrit en base.
// ============================================================================
import type { TaxRuleRef, TaxRuleTrashEntry } from "./types";

/** Un motif de retrait ou de restauration : trois caractères au moins. */
const MOTIF_MIN = 3;

/**
 * Le verdict d'une restauration, calculé sans écrire.
 *
 * Refus nommés : l'entrée n'est pas dans la corbeille ; le motif est vide ; une
 * version du même code porte **déjà** cette date d'effet (restaurer créerait le
 * chevauchement que la P184 signale et que la P185 sert à retirer).
 */
export function verdictRestauration(
  corbeille: TaxRuleTrashEntry[],
  rules: TaxRuleRef[],
  id: string,
  motif: string,
): { ok: boolean; error?: string; entree?: TaxRuleTrashEntry } {
  const entree = corbeille.find((e) => e.regle.id === id);
  if (!entree) return { ok: false, error: `Version inconnue dans la corbeille : ${id}.` };
  if (String(motif ?? "").trim().length < MOTIF_MIN) {
    return { ok: false, error: "Restauration refusée : elle doit dire son motif (au moins 3 caractères)." };
  }
  if (rules.some((r) => r.id === id)) {
    return { ok: false, error: `Cette version est déjà au registre : ${id}.` };
  }
  const jour = entree.regle.effectiveFrom;
  const conflit = rules.find((r) => r.code === entree.regle.code && (r.effectiveFrom ?? null) === (jour ?? null));
  if (conflit) {
    return {
      ok: false,
      error: `Restauration refusée : ${entree.regle.code} porte déjà une version ${jour ? `du ${jour}` : "sans date d'effet"} — deux versions du même jour se chevaucheraient.`,
    };
  }
  return { ok: true, entree };
}

/**
 * « TVA — version du 2027-01-01 (20 %) retirée le 2026-11-28 — motif : doublon »
 *
 * Une ligne de corbeille dit tout ce qu'il faut pour décider : le code, la
 * version, quand elle a été retirée, et pourquoi.
 */
export function phraseEntree(e: TaxRuleTrashEntry): string {
  const r = e.regle;
  const quand = r.effectiveFrom ? `du ${r.effectiveFrom}` : "sans date d'effet";
  return `${r.code} — version ${quand} (${r.rate} %) retirée le ${e.retireeLe.slice(0, 10)} — motif : ${e.motif}`;
}
