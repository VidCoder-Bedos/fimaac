// ============================================================================
// FIMAAC — La date : un seul lecteur (P71)
//
// Constat : deux lecteurs se partageaient les dates d'un dossier, et ils ne
// reconnaissaient pas la même chose. `entryImport.parseImportDate` acceptait
// JJ/MM/AAAA mais refusait un **numéro de série Excel** (`46188`) et une année
// à deux chiffres (`15/06/26`) — deux formes que produisent les exports réels —
// et la ligne d'écriture était refusée : « Date illisible, refusée, jamais
// devinée ». `fec.fecDate`, lui, n'acceptait que l'ISO **rempli** : une date
// `2026-6-5` sortait **vide** dans le FEC, sans un mot.
//
// Ici : une seule lecture, qui rend toujours une date ISO `AAAA-MM-JJ` ou
// `null` — jamais une date devinée. Ce qu'elle reconnaît est écrit, ce qu'elle
// refuse aussi (31 février, série Excel d'avant mars 1900, texte libre).
// ============================================================================

/** Époque des numéros de série Excel (qui compte un 29 février 1900 inexistant). */
const EPOQUE_EXCEL = Date.UTC(1899, 11, 30);
const MS_JOUR = 86_400_000;

/** Compose une date ISO **si elle existe réellement**, sinon `null`. */
function iso(year: number, month: number, day: number): string | null {
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return null;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const d = new Date(Date.UTC(year, month - 1, day));
  // 31 février : le constructeur glisse au mois suivant, on refuse.
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) return null;
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Année à deux chiffres : 00–69 → 20xx, 70–99 → 19xx (pivot assumé, écrit ici). */
function anneeSurDeuxChiffres(aa: number): number {
  return aa <= 69 ? 2000 + aa : 1900 + aa;
}

/**
 * Numéro de série Excel → date ISO.
 *
 * Les séries 1–60 tombent dans la zone où Excel compte un 29 février 1900 qui
 * n'a jamais existé : leur conversion usuelle est fausse d'un jour, et aucune
 * comptabilité ne commence en 1900. On refuse plutôt que de deviner.
 */
function depuisSerieExcel(serie: number): string | null {
  if (!Number.isFinite(serie)) return null;
  const jours = Math.floor(serie);
  if (jours <= 60 || jours > 2_958_465) return null;
  const d = new Date(EPOQUE_EXCEL + jours * MS_JOUR);
  return iso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

/**
 * Lit une date et rend sa forme canonique `AAAA-MM-JJ`, ou `null`.
 *
 * Reconnaît — et c'est la liste complète :
 *   · un objet `Date` (cellule de classeur) ;
 *   · un numéro de série Excel (`46188`) ;
 *   · `AAAA-MM-JJ`, rempli ou non (`2026-6-5`) ;
 *   · `AAAAMMJJ` (format FEC) ;
 *   · une date ISO horodatée (`2026-06-15T00:00:00.000Z`) ;
 *   · `JJ/MM/AAAA`, `JJ-MM-AAAA`, `JJ.MM.AAAA`, avec année à 2 ou 4 chiffres.
 */
export function parseDate(value: unknown): string | null {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    return iso(value.getUTCFullYear(), value.getUTCMonth() + 1, value.getUTCDate());
  }
  if (typeof value === "number") return depuisSerieExcel(value);

  const texte = String(value ?? "").trim();
  if (!texte) return null;

  // ISO horodatée : la partie date suffit, le fuseau ne déplace pas un jour comptable.
  let m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ]\d{2}:\d{2})/.exec(texte);
  if (m) return iso(Number(m[1]), Number(m[2]), Number(m[3]));

  m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(texte);
  if (m) return iso(Number(m[1]), Number(m[2]), Number(m[3]));

  // AAAAMMJJ (le FEC écrit ainsi) — testé avant la série pour ne pas la confondre.
  m = /^(\d{4})(\d{2})(\d{2})$/.exec(texte);
  if (m) return iso(Number(m[1]), Number(m[2]), Number(m[3]));

  m = /^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2}|\d{4})$/.exec(texte);
  if (m) {
    const annee = m[3].length === 2 ? anneeSurDeuxChiffres(Number(m[3])) : Number(m[3]);
    return iso(annee, Number(m[2]), Number(m[1]));
  }

  // Série Excel écrite en texte (« 46188 ») : 5 chiffres, comme un export CSV.
  if (/^\d{5}$/.test(texte)) return depuisSerieExcel(Number(texte));

  return null;
}
