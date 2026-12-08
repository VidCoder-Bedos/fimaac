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
import { parametreEnVigueur, parametresDuCode, phraseParametreEnVigueur } from "./seuilsFiscaux";
import type { TaxRuleRef } from "./types";
import { messageRefus } from "./refusAction";

interface GroupeRegles {
  code: string;
  nom: string;
  /** Du plus ancien au plus récent (les règles sans date d'abord). */
  versions: TaxRuleRef[];
  /** La version qui vaut à la date demandée, s'il y en a une. */
  enVigueur: TaxRuleRef | null;
  /** Dates d'effet portées par plus d'une version : un chevauchement à voir. */
  doublons: string[];
  /**
   * P188 — les paramètres fiscaux que ce code porte (27 bis / 27 ter), lus à la
   * date demandée : la valeur **en vigueur**, ou son repli nommé. La vue par code
   * disait le taux mais pas le seuil, qui vit pourtant sur la même règle.
   */
  parametres: string[];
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
    const parametres = parametresDuCode(code).map((p) =>
      phraseParametreEnVigueur(p, parametreEnVigueur(rules, p, dateDuJour)),
    );
    out.push({ code, nom: versions[0]?.name ?? code, versions, enVigueur, doublons, parametres });
  }
  return out;
}

/**
 * « 2 versions · en vigueur : 20 % depuis le 2027-01-01 » — ce que la carte dit
 * avant qu'on l'ouvre. Une phrase, jamais un compte muet.
 */
export function phraseGroupe(g: GroupeRegles, dateDuJour: string): string {
  const n = g.versions.length;
  const compte = n > 1 ? messageRefus("REGISTRE_VERSIONS", { n }) : messageRefus("REGISTRE_UNE_VERSION");
  if (g.enVigueur) {
    const depuis = g.enVigueur.effectiveFrom
      ? messageRefus("REGISTRE_DEPUIS", { date: g.enVigueur.effectiveFrom })
      : messageRefus("REGISTRE_TOUTE_PERIODE");
    return messageRefus("REGISTRE_EN_VIGUEUR", { compte, jour: dateDuJour, taux: g.enVigueur.rate, depuis });
  }
  return messageRefus("REGISTRE_AUCUNE_VIGUEUR", { compte, jour: dateDuJour });
}

/** Ce qu'il faut dire quand deux versions portent la même date d'effet. */
export function phraseDoublons(g: GroupeRegles): string | null {
  if (g.doublons.length === 0) return null;
  return messageRefus("REGISTRE_DOUBLONS", { dates: g.doublons.join(", ") });
}

/**
 * P185 — un chevauchement nommé se résout là où il est nommé.
 *
 * La P184 signale deux versions datées du même jour mais n'offre aucun geste :
 * l'écran dit le problème et laisse l'utilisateur aller le corriger ailleurs, ou
 * nulle part. Ici le verdict d'un retrait, calculé sans écrire : il faut un
 * motif, il doit rester **au moins une version** du code, et la règle doit
 * exister.
 */
export function verdictRetraitVersion(
  groupes: GroupeRegles[],
  code: string,
  id: string,
  motif: string,
): { ok: boolean; error?: string; groupe?: GroupeRegles; version?: TaxRuleRef } {
  const groupe = groupes.find((g) => g.code === code);
  if (!groupe) return { ok: false, error: messageRefus("REGISTRE_AUCUNE_REGLE", { code }) };
  const version = groupe.versions.find((v) => v.id === id);
  if (!version) return { ok: false, error: messageRefus("REGISTRE_VERSION_INCONNUE", { code, id }) };
  if (groupe.versions.length <= 1) {
    return { ok: false, error: messageRefus("REGISTRE_UNE_SEULE_VERSION", { code }) };
  }
  if (String(motif ?? "").trim().length < 3) {
    return { ok: false, error: messageRefus("RETRAIT_MOTIF") };
  }
  return { ok: true, groupe, version };
}
