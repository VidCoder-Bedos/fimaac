// ============================================================================
// FIMAAC — P177 : une date d'effet se pose là où la règle se lit
//
// La P172 a appris au moteur qu'une règle fiscale ne vaut qu'à partir de sa
// `effectiveFrom`. L'écran, lui, n'en montrait rien et n'en écrivait rien : la
// donnée existait, la main qui devait la poser n'existait pas.
//
// Règle posée ici : une date d'effet est une **date réelle** au format
// AAAA-MM-JJ, ou rien. `2026-02-30` n'existe pas ; `2026-13-01` non plus ;
// `01/07/2026` n'est pas le format de la base. Aucune fonction de ce module
// n'écrit en base.
// ============================================================================

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Vrai seulement pour une date **réelle** au format AAAA-MM-JJ.
 *
 * Le contrôle de réalité est fait par le calendrier lui-même : reconstruire la
 * date et comparer les trois champs attrape « 30 février » et « 31 avril » sans
 * table de jours par mois.
 */
export function estDateEffetValide(valeur: unknown): valeur is string {
  if (typeof valeur !== "string" || !ISO.test(valeur)) return false;
  const [a, m, j] = valeur.split("-").map(Number);
  if (a < 1900 || a > 2999) return false;
  const d = new Date(Date.UTC(a, m - 1, j));
  return d.getUTCFullYear() === a && d.getUTCMonth() === m - 1 && d.getUTCDate() === j;
}

/** Ce que l'écran affiche : la date, ou le fait qu'il n'y en a pas. */
export function libelleDateEffet(date: string | null | undefined): string {
  return estDateEffetValide(date) ? `en vigueur depuis le ${date}` : "aucune date — vaut sur toute période";
}
