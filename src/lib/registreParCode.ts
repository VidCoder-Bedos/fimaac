// ============================================================================
// FIMAAC — P184 : le registre se lit par code, et la version en vigueur se voit
//
// La P179 a permis de versionner une règle : `db.taxRules` peut désormais porter
// plusieurs reprises d'un même code. L'écran d'administration les affichait
// **à plat**, l'une sous l'autre, sans dire laquelle vaut aujourd'hui — deux
// cartes « TVA — … » identiques en apparence.
//
// Ici : les règles se groupent par code, chaque version garde sa date, la
// version en vigueur est désignée, et deux versions datées du même jour sont
// signalées (la P179 les refuse à la saisie ; les données antérieures, elles,
// peuvent en contenir). Aucune fonction de ce module n'écrit en base.
// ============================================================================
import type { TaxRuleRef } from "./types";

interface GroupeRegles {
  code: string;
  nom: string;
  /** Du plus ancien au plus récent (les règles sans date d'abord). */
  versions: TaxRuleRef[];
  /** La version qui vaut à la date demandée, s'il y en a une. */
  enVigueur: TaxRuleRef | null;
  /** Dates d'effet portées par plus d'une version : un chevauchement à voir. */
  doublons: string[];
}

/** Les règles groupées par code, dans l'ordre alphabétique des codes. */
export function regrouperParCode(rules: TaxRuleRef[], dateDuJour: string): GroupeRegles[] {
  const parCode = new Map<string, TaxRuleRef[]>();
  for (const r of rules) {
    const liste = parCode.get(r.code) ?? [];
    liste.push(r);
    parCode.set(r.code, liste);
  }
  const out: GroupeRegles[] = [];
  for (const code of [...parCode.keys()].sort((a, b) => a.localeCompare(b))) {
    const versions = (parCode.get(code) ?? [])
      .slice()
      .sort((a, b) => (a.effectiveFrom ?? "").localeCompare(b.effectiveFrom ?? ""));
    const enVigueur = [...versions].reverse().find((r) => !r.effectiveFrom || r.effectiveFrom <= dateDuJour) ?? null;
    const vues = new Map<string, number>();
    for (const v of versions) {
      if (!v.effectiveFrom) continue;
      vues.set(v.effectiveFrom, (vues.get(v.effectiveFrom) ?? 0) + 1);
    }
    const doublons = [...vues.entries()].filter(([, n]) => n > 1).map(([d]) => d).sort();
    out.push({ code, nom: versions[0]?.name ?? code, versions, enVigueur, doublons });
  }
  return out;
}

/**
 * « 2 versions · en vigueur : 20 % depuis le 2027-01-01 » — ce que la carte dit
 * avant qu'on l'ouvre. Une phrase, jamais un compte muet.
 */
export function phraseGroupe(g: GroupeRegles, dateDuJour: string): string {
  const n = g.versions.length;
  const compte = `${n} version${n > 1 ? "s" : ""}`;
  if (g.enVigueur) {
    const depuis = g.enVigueur.effectiveFrom ? `depuis le ${g.enVigueur.effectiveFrom}` : "sur toute période";
    return `${compte} · en vigueur au ${dateDuJour} : ${g.enVigueur.rate} % ${depuis}`;
  }
  return `${compte} · aucune version en vigueur au ${dateDuJour}`;
}

/** Ce qu'il faut dire quand deux versions portent la même date d'effet. */
export function phraseDoublons(g: GroupeRegles): string | null {
  if (g.doublons.length === 0) return null;
  const jours = g.doublons.join(", ");
  return `Deux versions portent la même date d'effet (${jours}) : une seule peut s'appliquer, la plus récente l'emporte en silence.`;
}
