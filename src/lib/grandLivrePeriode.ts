/**
 * P145 — Le grand livre d'une période, avec son solde d'ouverture.
 *
 * Reste de la P129/P144 : le grand livre se lisait **entier** (tout l'historique
 * du compte). « Le grand livre de mars » demandait de filtrer à l'œil, et un
 * simple filtre sur les lignes aurait été faux : la première ligne de mars
 * n'aurait plus porté le solde **après** elle, mais le solde depuis l'origine du
 * compte — un grand livre tronqué qui ment sur sa colonne de solde.
 *
 * Deux règles ici, pures :
 *   · **le solde d'ouverture est calculé** (tout ce qui précède la fenêtre), il
 *     n'est pas omis : sans lui, la période ne s'explique pas ;
 *   · **les soldes restent ceux du compte** : une somme ne change pas parce
 *     qu'on la coupe, et un solde cumulé n'a pas à être recalculé. Ce qui
 *     manquait sans l'ouverture, c'est le **point de départ** : la première ligne
 *     de mars portait 60 000 sans que l'écran dise d'où venaient ces 60 000.
 *
 * Une fenêtre invalide (date illisible, `du` après `au`) ne filtre **rien** :
 * un filtre muet vaut mieux qu'un grand livre vide sans explication.
 */
import type { MouvementGrandLivre } from "./grandLivreOrdre";

const ISO = /^\d{4}-\d{2}-\d{2}$/;

interface GrandLivrePeriode {
  /** Solde du compte **avant** la première ligne de la fenêtre. */
  ouverture: number;
  /** Mouvements de la fenêtre, soldes rebasés sur l'ouverture. */
  lignes: MouvementGrandLivre[];
  /** Nombre de mouvements hors fenêtre (avant + après) : ce que l'écran ne montre pas. */
  horsFenetre: number;
}

/** Une borne vide est acceptée ; une borne écrite doit être une date ISO. */
function borneValide(v: string): boolean {
  return v === "" || ISO.test(v);
}

/** La fenêtre est-elle exploitable ? (`du` après `au` = non.) */
function fenetreValide(du: string, au: string): boolean {
  if (!borneValide(du) || !borneValide(au)) return false;
  return !(du && au && du > au);
}

/**
 * Les mouvements d'une fenêtre, leur solde d'ouverture et les soldes rebasés.
 * Une fenêtre invalide rend **tout** le grand livre, soldes d'origine.
 */
export function mouvementsDansFenetre(mouvements: readonly MouvementGrandLivre[], du = "", au = ""): GrandLivrePeriode {
  if (!fenetreValide(du, au)) {
    return { ouverture: 0, lignes: [...mouvements], horsFenetre: 0 };
  }
  const avant = mouvements.filter((m) => du !== "" && m.date < du);
  const apres = mouvements.filter((m) => au !== "" && m.date > au);
  const dans = mouvements.filter((m) => !avant.includes(m) && !apres.includes(m));
  const ouverture = avant.reduce((s, m) => s + m.debit - m.credit, 0);
  let solde = ouverture;
  const lignes = dans.map((m) => {
    solde += m.debit - m.credit;
    return { ...m, solde };
  });
  return { ouverture, lignes, horsFenetre: avant.length + apres.length };
}

/**
 * Ce que dit l'écran quand une fenêtre est posée : la période, l'ouverture et
 * ce qui reste dehors. `null` quand la fenêtre est vide — il n'y a rien à dire.
 */
export function resumerFenetre(du: string, au: string, periode: GrandLivrePeriode): string | null {
  if (periode.horsFenetre === 0 && !du && !au) return null;
  const bornes = du && au ? `du ${du} au ${au}` : du ? `à partir du ${du}` : `jusqu'au ${au}`;
  const ouverture = new Intl.NumberFormat("fr-FR").format(Math.abs(periode.ouverture));
  const sens = periode.ouverture > 0 ? "débiteur" : periode.ouverture < 0 ? "créditeur" : "nul";
  return `Grand livre ${bornes} : ${periode.lignes.length} mouvement(s), solde d'ouverture ${ouverture} FCFA (${sens})` +
    (periode.horsFenetre > 0 ? ` · ${periode.horsFenetre} mouvement(s) hors période` : "") + ".";
}
