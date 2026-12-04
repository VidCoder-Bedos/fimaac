// ============================================================================
// FIMAAC — P138 : une trace de lettrage nomme ses lignes
//
// La P62 lisait la date de lettrage dans l'audit, mais l'audit ne parlait que
// d'un **code** : « N ligne(s) lettrées : A ». Deux conséquences mesurables :
//
//   1. dès qu'un code servait deux fois (deux comptes, ou un code repris après
//      délettrage), plus aucune ligne ne pouvait être datée — l'export perdait
//      une information que le journal d'audit connaissait ;
//   2. `unletterLines` n'écrivait **aucune** trace : le FEC perdait un
//      EcritureLet sans qu'aucune ligne du journal ne dise qui l'avait retiré.
//
// Règle posée ici : la trace nomme ce qu'elle a touché. Le texte destiné à
// l'humain reste en tête ; une partie machine, séparée par un marqueur, porte
// les couples (écriture, ligne). Aucune fonction de ce module n'écrit en base.
// ============================================================================
import type { AuditLog } from "./types";
import { jourDe } from "./fecDates";

/** Une ligne désignée par son écriture et son identifiant de ligne. */
interface RefLigne {
  entryId: string;
  lineId: string;
}

/** Marqueur séparant le texte lisible de la désignation machine. */
const MARQUEUR = " · lignes: ";

const cle = (r: RefLigne) => `${r.entryId}:${r.lineId}`;

/** Ce qu'un humain lit dans le journal : le geste, le compte, le code. */
const teteDeTrace = (verbe: string, n: number, code: string) => `${n} ligne(s) ${verbe} : ${code}`;

/** Les couples valides, sans doublon, dans l'ordre reçu. */
function couplesValides(refs: RefLigne[]): string[] {
  const vus = new Set<string>();
  const out: string[] = [];
  for (const r of refs) {
    if (!r.entryId || !r.lineId) continue;
    const k = cle(r);
    if (vus.has(k)) continue;
    vus.add(k);
    out.push(k);
  }
  return out;
}

function assembler(verbe: string, code: string, refs: RefLigne[], suffixe = ""): string {
  const couples = couplesValides(refs);
  // Le compte de la phrase et la liste disent la même chose : une trace qui
  // annonce « 3 » et n'en nomme que deux serait un demi-mensonge.
  return teteDeTrace(verbe, couples.length, code) + suffixe + (couples.length ? MARQUEUR + couples.join(", ") : "");
}

/** Trace d'un lettrage : « 2 ligne(s) lettrées : A · lignes: e:l, e:l ». */
export function resumerLettrage(code: string, refs: RefLigne[]): string {
  return assembler("lettrées", code, refs);
}

/**
 * Trace d'un délettrage — le geste inverse méritait aussi sa ligne, et la P176
 * lui donne son **motif** : « 1 ligne(s) délettrée(s) : A — motif : erreur de
 * code · lignes: e:l ».
 *
 * Le motif passe **avant** le marqueur machine : les identifiants de lignes
 * restent en dernier et `refsTrace` continue de les lire.
 */
export function resumerDelettrage(code: string, refs: RefLigne[], motif?: string): string {
  const texte = String(motif ?? "").trim();
  return assembler("délettrée(s)", code, refs, texte ? ` — motif : ${texte}` : "");
}

/**
 * Le texte d'une trace tel qu'un humain doit le lire : la partie machine
 * (identifiants de lignes, illisibles) est retirée. L'écran du journal d'audit
 * affiche ce texte ; la donnée reste entière dans `after`.
 */
export function texteSansRefs(after: string | null | undefined): string {
  const texte = String(after ?? "");
  const i = texte.indexOf(MARQUEUR);
  return (i < 0 ? texte : texte.slice(0, i)).trim();
}

/**
 * Les lignes désignées par une trace, si elle en désigne.
 *
 * `[]` couvre deux cas distincts et volontairement confondus ici : la trace est
 * antérieure à la P138 (elle ne pouvait pas nommer ses lignes) ou elle est
 * illisible. Dans les deux cas, on ne devine pas : la date retombera sur la
 * règle de la P62 (code unique).
 */
export function refsTrace(log: AuditLog): RefLigne[] {
  const texte = String(log.after ?? "");
  const i = texte.indexOf(MARQUEUR);
  if (i < 0) return [];
  const out: RefLigne[] = [];
  for (const brut of texte.slice(i + MARQUEUR.length).split(",")) {
    const morceau = brut.trim();
    const j = morceau.indexOf(":");
    if (j <= 0 || j === morceau.length - 1) continue;
    out.push({ entryId: morceau.slice(0, j), lineId: morceau.slice(j + 1) });
  }
  return out;
}

/**
 * Date de lettrage de chaque ligne nommée par une trace.
 *
 * Une ligne peut avoir été lettrée, délettrée, puis relettrée : c'est la trace
 * la plus **récente** qui décrit son état. Les délettrages ne datent rien — ils
 * retirent ; une ligne délettrée ne porte plus de code, donc ne sort pas au FEC.
 */
export function datesDeLettrageParLigne(logs: AuditLog[]): Map<string, string> {
  const dates = new Map<string, string>();
  for (const log of logs) {
    if (log.action !== "LETTER") continue;
    const jour = jourDe(log.createdAt);
    if (!jour) continue;
    for (const ref of refsTrace(log)) {
      const k = cle(ref);
      const dedans = dates.get(k);
      if (!dedans || jour > dedans) dates.set(k, jour);
    }
  }
  return dates;
}

/**
 * P183 — le motif d'un délettrage, relu dans la trace.
 *
 * La P176 l'a placé **avant** le marqueur machine pour que `refsTrace` continue
 * de lire les lignes ; l'écran qui raconte l'historique d'un code doit pouvoir
 * l'extraire sans connaître cet ordre.
 */
export function motifTrace(after: string | null | undefined): string | null {
  const tete = texteSansRefs(after);
  const marque = " — motif : ";
  const i = tete.indexOf(marque);
  if (i < 0) return null;
  const motif = tete.slice(i + marque.length).trim();
  return motif || null;
}

/**
 * P183 — combien de lignes une trace a touchées.
 *
 * Les traces de la P138 portent la désignation machine ; celles d'avant ne
 * l'ont pas, mais leur tête annonce « 2 ligne(s) … ». On lit donc la tête en
 * dernier recours, au lieu de compter zéro.
 */
export function nombreLignesTrace(log: AuditLog): number {
  const refs = refsTrace(log).length;
  if (refs > 0) return refs;
  const m = /^(\d+) ligne/.exec(texteSansRefs(log.after));
  return m ? Number(m[1]) : 0;
}
