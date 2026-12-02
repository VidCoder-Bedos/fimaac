/**
 * P132 — Les conditions de règlement d'un tiers, lues une seule fois.
 *
 * `parseDays` vivait en privé dans `lib/ledger.ts`, avec ses défauts implicites :
 * pas de conditions → **30 jours** ; « comptant » → 0 ; « mensuel » → 30 ; un
 * nombre dans la chaîne → ce nombre. La balance âgée et l'échéancier en dépendaient
 * sans que la règle soit nommée ni testable. Elle l'est ici.
 */

/** Nombre de jours de règlement d'une condition écrite en clair. */
export function joursEcheance(conditions?: string): number {
  if (!conditions) return 30;
  if (/comptant/i.test(conditions)) return 0;
  const m = conditions.match(/(\d+)/);
  if (m) return parseInt(m[1], 10);
  if (/mensuel/i.test(conditions)) return 30;
  return 30;
}
