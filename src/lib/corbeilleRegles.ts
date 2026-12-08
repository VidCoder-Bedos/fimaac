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
import { messageRefus } from "./refusAction";

/** Un motif de retrait, de restauration ou d'oubli : trois caractères au moins. */
const MOTIF_MIN = 3;

/**
 * P193 — combien de jours une version reste dans la corbeille avant de pouvoir
 * être **oubliée**.
 *
 * La P189 a rangé les versions retirées au lieu de les effacer ; sans borne, la
 * corbeille garde tout pour toujours et « oublié » n'est plus un mot possible.
 * Un trimestre est le délai d'une relecture : le temps de s'apercevoir qu'un
 * retrait était une erreur, et de le réparer.
 */
const JOURS_AVANT_OUBLI = 90;

/** Jours entiers passés dans la corbeille (0 si la date est illisible). */
function joursEnCorbeille(e: TaxRuleTrashEntry, dateJour: string): number {
  const debut = Date.parse(e.retireeLe.slice(0, 10));
  const fin = Date.parse(dateJour.slice(0, 10));
  if (!Number.isFinite(debut) || !Number.isFinite(fin)) return 0;
  return Math.max(0, Math.floor((fin - debut) / 86_400_000));
}

/** « oubliable à partir du 2027-03-01 » ou « oubliable dès maintenant ». */
export function phraseOubli(e: TaxRuleTrashEntry, dateJour: string): string {
  const debut = Date.parse(e.retireeLe.slice(0, 10));
  // Une date de retrait illisible (donnée ancienne, import abîmé) ne doit pas
  // faire planter l'écran : le badge est rendu pour **chaque** entrée.
  if (!Number.isFinite(debut)) return messageRefus("OUBLI_DATE_ILLISIBLE");
  const jours = joursEnCorbeille(e, dateJour);
  if (jours >= JOURS_AVANT_OUBLI) return messageRefus("OUBLI_POSSIBLE");
  const jour = new Date(debut + JOURS_AVANT_OUBLI * 86_400_000)
    .toISOString()
    .slice(0, 10);
  return messageRefus("OUBLI_A_PARTIR", { jour, jours: JOURS_AVANT_OUBLI - jours });
}

/**
 * Le verdict d'un **oubli**, calculé sans écrire.
 *
 * Une version retirée peut être oubliée — mais pas tout de suite, et pas sans
 * motif : l'oubli détruit la seule copie de la version, le journal en garde la
 * description. Refus nommés : entrée inconnue, motif vide, entrée trop récente
 * (avec la date à partir de laquelle elle devient oubliable).
 */
export function verdictOubli(
  corbeille: TaxRuleTrashEntry[],
  id: string,
  motif: string,
  dateJour: string,
): { ok: boolean; error?: string; entree?: TaxRuleTrashEntry } {
  const entree = corbeille.find((e) => e.regle.id === id);
  if (!entree) return { ok: false, error: messageRefus("CORBEILLE_VERSION_INCONNUE", { id }) };
  if (String(motif ?? "").trim().length < MOTIF_MIN) {
    return { ok: false, error: messageRefus("OUBLI_MOTIF") };
  }
  const jours = joursEnCorbeille(entree, dateJour);
  if (jours < JOURS_AVANT_OUBLI) {
    return {
      ok: false,
      error: messageRefus("OUBLI_TROP_TOT", { jours, seuil: JOURS_AVANT_OUBLI, phrase: phraseOubli(entree, dateJour) }),
    };
  }
  return { ok: true, entree };
}

/** Ce que le journal écrit pour un oubli : tout ce qui disparaît de la corbeille. */
export function phraseOubliTrace(e: TaxRuleTrashEntry, motif: string): string {
  const r = e.regle;
  const quand = r.effectiveFrom ? `du ${r.effectiveFrom}` : "sans date d'effet";
  return `${r.code} — version ${quand} (${r.rate} %) oubliée de la corbeille (retirée le ${e.retireeLe.slice(0, 10)}, motif du retrait : ${e.motif}) — motif de l'oubli : ${motif.trim()}`;
}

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
  if (!entree) return { ok: false, error: messageRefus("CORBEILLE_VERSION_INCONNUE", { id }) };
  if (String(motif ?? "").trim().length < MOTIF_MIN) {
    return { ok: false, error: messageRefus("RESTAURATION_MOTIF") };
  }
  if (rules.some((r) => r.id === id)) {
    return { ok: false, error: messageRefus("CORBEILLE_DEJA_AU_REGISTRE", { id }) };
  }
  const jour = entree.regle.effectiveFrom;
  const conflit = rules.find((r) => r.code === entree.regle.code && (r.effectiveFrom ?? null) === (jour ?? null));
  if (conflit) {
    return {
      ok: false,
      error: messageRefus("RESTAURATION_CHEVAUCHEMENT", {
        code: entree.regle.code,
        quand: jour ? messageRefus("VERSION_DU", { jour }) : messageRefus("VERSION_SANS_DATE_EFFET"),
      }),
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
  const quand = r.effectiveFrom
    ? messageRefus("VERSION_DU", { jour: r.effectiveFrom })
    : messageRefus("VERSION_SANS_DATE_EFFET");
  return messageRefus("CORBEILLE_ENTREE", {
    code: r.code, quand, taux: r.rate, jour: e.retireeLe.slice(0, 10), motif: e.motif,
  });
}
