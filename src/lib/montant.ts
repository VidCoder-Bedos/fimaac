// ============================================================================
// FIMAAC — Le montant : un seul jugement (P69, élargi P70)
//
// Constat : cinq lecteurs lisaient un montant, et une même cellule recevait
// jusqu'à **quatre** réponses. Mesuré sur « 1,250,000 » : 1 FCFA pour
// `importers.parseAmount`, 1 pour `format.parseFcfa`, 1 250 pour
// `entryImport.parseImportAmount`, 1 250 000 pour le noyau de la balance.
// Sur « 12,345 » : 12, 12, 12,345 et 12 345. Sur « 2 500- » : +2 500 (le signe
// perdu) ou −2 500 selon le lecteur.
//
// Ici : **une** règle de lecture, exposée aux lecteurs, qui ne décide que de ce
// qui est un montant et de sa valeur exacte. Chaque appelant garde son contrat
// (zéro par défaut, refus explicite, arrondi au franc, multiplicateur `k`/`M`
// de la saisie compacte) — ces contrats sont des **politiques d'appel**, pas
// des règles de lecture.
//
// Règles, dans l'ordre (l'ordre porte du sens) :
//   1. parenthèses → négatif ; signe final `-` → négatif ; signe initial → signe
//   2. la monnaie est retirée (FCFA, XOF, EUR, USD…) AVANT le suffixe, sinon le
//      `D` final de `USD` serait lu comme un « débit »
//   3. suffixe de sens `D` / `C` / `Dr` / `Cr` : il donne le côté, pas le signe
//   4. séparateurs : le dernier rencontré est décimal ; une virgule suivie de
//      trois chiffres dans un nombre plus long est un séparateur de milliers
//      (« 12,345 » = 12 345) — en FCFA, il n'y a pas de centimes
// ============================================================================

/** Retire le bruit autour d'un montant et rend sa valeur exacte, ou `null`. */
export function parseMontant(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  let s = String(value ?? "").trim();
  if (!s) return null;

  let negative = false;
  if (/^\(.*\)$/.test(s)) { negative = true; s = s.slice(1, -1); }
  // Signe final (« 2 500- ») et signes typographiques (« −3 000 »).
  if (/[-\u2212\u2013\u2014]+\s*$/.test(s)) { negative = true; s = s.replace(/[-\u2212\u2013\u2014]+\s*$/, ""); }

  s = s.replace(/(fcfa|xof|xaf|eur|usd|€|\$)/gi, "").trim();
  // Étiquettes fiscales accolées au montant (« 12 000 TTC », « 8 500 HT ») :
  // ce sont des mots, pas des chiffres — mais « abc » reste refusé.
  s = s.replace(/\s*(ht|ttc|tva)$/i, "").trim();
  // Suffixe de sens comptable, retiré après la monnaie et avant les séparateurs.
  s = s.replace(/\s*(dr|cr|d|c)$/i, "");
  s = s.replace(/\s|\u00a0|\u202f/g, "");

  if (/^[-\u2212\u2013\u2014]/.test(s)) { negative = true; s = s.replace(/^[-\u2212\u2013\u2014]+/, ""); }
  if (s.startsWith("+")) s = s.slice(1);
  if (!/\d/.test(s)) return null;
  if (!/^[\d.,]+$/.test(s)) return null;

  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  if (lastComma >= 0 && lastDot >= 0) {
    // Le dernier séparateur rencontré est le séparateur décimal.
    if (lastComma > lastDot) s = s.replace(/\./g, "").replace(",", ".");
    else s = s.replace(/,/g, "");
  } else if (lastComma >= 0) {
    const decimals = s.length - lastComma - 1;
    s = decimals === 3 && s.length > 4 ? s.replace(/,/g, "") : s.replace(",", ".");
  } else if (lastDot >= 0) {
    const decimals = s.length - lastDot - 1;
    if (decimals === 3 && s.length > 4) s = s.replace(/\./g, "");
  }
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return negative ? -n : n;
}
