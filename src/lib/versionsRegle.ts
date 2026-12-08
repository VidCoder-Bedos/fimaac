// ============================================================================
// FIMAAC — P179 : une règle qui change prend une version, elle ne se réécrit pas
//
// Jusqu'ici, changer un taux ou décaler une date **réécrivait** la règle : la
// version précédente n'existait plus que dans le journal, et rien n'empêchait
// deux règles du même code de prendre effet le même jour — la plus récente
// l'emportait en silence, l'autre devenait inatteignable.
//
// Ici : le verdict d'un changement est calculé sans écrire, et il est nommé.
// Quatre issues, et une seule trace pour un seul geste :
//   · « rien »     — la valeur saisie est celle qui est déjà là ;
//   · « maj »      — même date, taux ou badge corrigés sur place ;
//   · « date »     — même taux, la date de **cette** version se corrige ;
//   · « nouvelle » — taux différent : une version datée naît, la devancière
//                    reste intacte. Une date déjà prise est un refus ; une date
//                    antérieure à celle qu'on remplace aussi.
// ============================================================================
import { estDateEffetValide } from "./dateEffet";
import type { TaxRuleRef } from "./types";
import { messageRefus } from "./refusAction";

export interface ChangementRegle {
  taux: number;
  dateEffet: string | null;
  verifie: boolean;
}

type ModeChangement = "rien" | "maj" | "date" | "nouvelle";

type VerdictVersion =
  | { ok: true; mode: ModeChangement }
  | { ok: false; error: string };

/** Les reprises du même code, de la plus ancienne à la plus récente. */
export function versionsDuCode(rules: TaxRuleRef[], code: string): TaxRuleRef[] {
  return rules
    .filter((r) => r.code === code)
    .slice()
    .sort((a, b) => (a.effectiveFrom ?? "").localeCompare(b.effectiveFrom ?? ""));
}

/** « au 2026-07-01 · 20 % » — ce que la liste des versions affiche. */
export function libelleVersion(r: TaxRuleRef): string {
  const date = r.effectiveFrom
    ? messageRefus("VERSION_AU", { date: r.effectiveFrom })
    : messageRefus("VERSION_SANS_DATE_LIBELLE");
  const verifie = r.verified ? messageRefus("VERSION_VERIFIEE") : "";
  return `${date} · ${r.rate} %${verifie}`;
}

/**
 * Ce que produirait un changement sur `rule`. Ne modifie rien : l'appelant
 * applique le verdict.
 */
export function verdictNouvelleVersion(
  rules: TaxRuleRef[],
  rule: TaxRuleRef,
  changement: ChangementRegle,
): VerdictVersion {
  const { taux, verifie } = changement;
  const date = changement.dateEffet === null || changement.dateEffet === "" ? null : changement.dateEffet;
  if (date !== null && !estDateEffetValide(date)) {
    return { ok: false, error: messageRefus("VERSION_DATE_INVALIDE", { date }) };
  }
  if (!Number.isFinite(taux) || taux < 0 || taux > 100) {
    return { ok: false, error: messageRefus("VERSION_TAUX_INVALIDE", { taux: String(changement.taux) }) };
  }
  const dateActuelle = rule.effectiveFrom ?? null;
  const memeTaux = Math.abs(rule.rate - taux) < 1e-9;
  const memeBadge = rule.verified === verifie;

  // Même date : on corrige la version en place, un seul geste, une seule trace.
  if (date === dateActuelle) {
    if (memeTaux && memeBadge) return { ok: true, mode: "rien" };
    return { ok: true, mode: "maj" };
  }

  // Date déjà portée par une autre reprise du même code : deux versions au même
  // jour rendraient l'une des deux inatteignable sans qu'aucun écran ne le dise.
  const prise = versionsDuCode(rules, rule.code).find((r) => r.id !== rule.id && (r.effectiveFrom ?? null) === date);
  if (prise) {
    return {
      ok: false,
      error: messageRefus("VERSION_DATE_PRISE", { code: rule.code, nom: prise.name, taux: prise.rate, quand: date === null ? messageRefus("VERSION_SANS_DATE") : messageRefus("VERSION_AU", { date }) }),
    };
  }

  // Même taux : la date de cette version se corrige — ce n'est pas une version
  // de plus, et faire naître un doublon au même taux n'aurait aucun sens.
  if (memeTaux) return { ok: true, mode: "date" };

  // Taux différent : une version naît. Elle ne peut pas prendre effet avant
  // celle qu'elle remplace.
  if (date !== null && dateActuelle !== null && date < dateActuelle) {
    return {
      ok: false,
      error: messageRefus("VERSION_DATE_AVANT", { date: dateActuelle }),
    };
  }
  return { ok: true, mode: "nouvelle" };
}

/** L'identifiant d'une version : lisible, stable, et sans collision entre codes. */
export function idVersion(rule: TaxRuleRef, dateEffet: string | null): string {
  return `${rule.id}~${dateEffet ?? "sans-date"}`;
}
