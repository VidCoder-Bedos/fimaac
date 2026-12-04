// ============================================================================
// FIMAAC — P180 : une seule fenêtre de report, lue dans la règle
//
// La P178 a appris à la déclaration d'IS à lire `reportDeficitAnnees` dans la
// règle. Les trois autres lecteurs de la même fenêtre — `deficit-chaine`,
// `deficit-expire` et la liquidation de la liasse — sont restés sur la constante
// de 5 ans. Mesuré : une règle à 1 an fait perdre un déficit né en 2023 pour la
// déclaration, pendant que le contrôle censé dire cette perte n'en dit rien.
//
// Ici la fenêtre se calcule **une fois**, et chaque lecteur la reçoit avec sa
// provenance : la règle en vigueur, ou le repli du code nommé comme tel.
// ============================================================================
import { REPORT_DEFICIT_ANNEES_DEFAUT } from "./fiscalite";
import type { TaxRuleRef } from "./types";

interface FenetreReport {
  /** Années de report applicables (jamais null : `null` reste possible côté moteur). */
  limiteAnnees: number;
  /** D'où vient la valeur : la règle IS en vigueur, ou le repli du code. */
  origine: "registre" | "defaut";
  /** La règle qui la porte, quand elle existe. */
  regleId?: string;
  /** Sa date d'effet, pour la phrase affichée. */
  dateEffet?: string;
}

/**
 * La fenêtre de report de l'exercice : la règle `IS` en vigueur au 31/12 la plus
 * récemment datée, si elle porte `reportDeficitAnnees` ; sinon le repli.
 */
export function fenetreReportDepuisRegles(rules: TaxRuleRef[], exercise: string): FenetreReport {
  const fin = `${exercise}-12-31`;
  const candidates = rules
    .filter((r) => r.code === "IS")
    .filter((r) => !r.effectiveFrom || r.effectiveFrom <= fin)
    .filter((r) => r.reportDeficitAnnees !== undefined)
    .sort((a, b) => (a.effectiveFrom ?? "").localeCompare(b.effectiveFrom ?? ""));
  const regle = candidates.at(-1);
  if (!regle) return { limiteAnnees: REPORT_DEFICIT_ANNEES_DEFAUT, origine: "defaut" };
  return {
    limiteAnnees: regle.reportDeficitAnnees!,
    origine: "registre",
    regleId: regle.id,
    dateEffet: regle.effectiveFrom,
  };
}

/** Ce que `deficitsReportablesAt` attend — une seule forme, un seul lieu. */
export function optionsFenetre(f: FenetreReport): { limiteAnnees: number } {
  return { limiteAnnees: f.limiteAnnees };
}

/** « report limité à 1 an (règle IS du 2026-01-01) » — la phrase des contrôles. */
export function phraseFenetre(f: FenetreReport): string {
  const annees = `${f.limiteAnnees} an${f.limiteAnnees > 1 ? "s" : ""}`;
  if (f.origine === "defaut") return `report limité à ${annees} (valeur par défaut, à confirmer)`;
  return `report limité à ${annees} (règle IS${f.dateEffet ? ` du ${f.dateEffet}` : " du registre"})`;
}

/**
 * P181 — quand la déclaration et le recalcul divergent, le contrôle doit dire
 * **pourquoi** : le montant stocké a été écrit sous une autre fenêtre. Sans
 * cette phrase, l'écart ressemble à une erreur de saisie et personne ne sait
 * qu'il suffit de régénérer la déclaration pour le résoudre.
 */
export function expliquerEcartDeficit(
  stocke: number,
  recalcul: number,
  fenetre: FenetreReport,
  exercise: string,
): { attendu: boolean; phrase: string } {
  const montant = (n: number) => `${Math.round(Math.abs(n))} FCFA`;
  const resolution = `Régénérer la déclaration IS de ${exercise} la réécrira avec ${phraseFenetre(fenetre)}.`;
  if (stocke > recalcul) {
    return {
      attendu: true,
      phrase: `La déclaration porte ${montant(stocke - recalcul)} de plus que ce que la fenêtre actuelle permet : elle a été écrite quand le report était plus long, ou avant que la durée ne soit réglée. ${resolution}`,
    };
  }
  return {
    attendu: false,
    phrase: `La déclaration porte ${montant(recalcul - stocke)} de moins que ce que la fenêtre permet : un déficit n'a pas été transporté. ${resolution}`,
  };
}
