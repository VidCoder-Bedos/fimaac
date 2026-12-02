/**
 * P135 — La balance âgée tombe juste, ou elle dit pourquoi.
 *
 * Depuis P133, la balance âgée ne compte plus les encours réglés : son total
 * devrait donc tomber **exactement** sur le solde des comptes collectifs
 * (411 clients, 401 fournisseurs). Mais un écart peut subsister, et il a une
 * seule cause connue : une ligne collective **sans tiers** (`thirdPartyId`
 * vide) — celle-là n'appartient à aucun encours, donc aucun âge.
 *
 * L'écran affichait le total sans jamais dire s'il était réconcilié. Ici, deux
 * fonctions pures : compter les lignes orphelines, et rendre un verdict lisible
 * — « ça tombe juste » ou « écart de X, voici la cause et l'écran qui la traite ».
 */
import type { JournalEntry } from "./types";

/** Une ligne est collective si son compte commence par 40, 41 (ou les codes donnés). */
function estCompteCollectif(code: string, prefixes: readonly string[] = ["40", "41"]): boolean {
  return prefixes.some((p) => (code || "").startsWith(p));
}

/** Nombre de **lignes** collectives validées qui ne portent aucun tiers. */
export function lignesCollectivesSansTiers(
  entries: readonly JournalEntry[],
  prefixes: readonly string[] = ["40", "41"],
): number {
  let n = 0;
  for (const e of entries) {
    if (e.status !== "validated") continue;
    for (const l of e.lines) {
      if (!estCompteCollectif(l.accountId, prefixes)) continue;
      if (!l.thirdPartyId && (l.debit || l.credit)) n++;
    }
  }
  return n;
}

interface VerdictRapprochement {
  /** Solde des comptes collectifs moins total de la balance âgée. */
  ecart: number;
  ok: boolean;
  titre: string;
  description: string;
}

/**
 * Le verdict : la balance âgée couvre-t-elle le solde des comptes collectifs ?
 * `sansTiers` n'est pas décoratif — c'est l'explication de l'écart, quand il y en a.
 */
export function rapprocherBalanceAgee(agee: number, collectifs: number, sansTiers: number): VerdictRapprochement {
  const ecart = collectifs - agee;
  if (ecart === 0) {
    return {
      ecart: 0,
      ok: true,
      titre: "Balance âgée réconciliée",
      description: "Son total tombe exactement sur le solde des comptes clients et fournisseurs.",
    };
  }
  const montant = new Intl.NumberFormat("fr-FR").format(Math.abs(ecart));
  if (sansTiers > 0) {
    return {
      ecart,
      ok: false,
      titre: `Écart de ${montant} FCFA`,
      description:
        `${sansTiers} ligne(s) de compte collectif ne portent aucun tiers : ` +
        "elles existent au grand livre mais dans aucun encours. L'écran « Tiers manquants » les liste et permet de les rattacher.",
    };
  }
  return {
    ecart,
    ok: false,
    titre: `Écart de ${montant} FCFA`,
    description:
      "Aucune ligne collective sans tiers : l'écart vient donc des règles d'encours (écritures non validées, lettrage ou conditions de règlement).",
  };
}
