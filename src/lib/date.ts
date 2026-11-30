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
//
// P86 — la même lecture reconnaît désormais le mois **en lettres**
// (« 15 mars 2026 »), parce qu'une facture française se date autant en lettres
// qu'en chiffres. La règle n'est pas recopiée ailleurs : l'OCR, l'import et le
// FEC en héritent.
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

// ---------------------------------------------------------------------------
// P86 — Les mois écrits en lettres.
//
// Une facture française se date « le 15 mars 2026 » aussi souvent que
// « 15/03/2026 ». Le lecteur unique ne connaissait que les chiffres : la date
// n'était donc pas lue du tout — une pièce avec sa date sous les yeux sortait
// « champ absent », sans même le signalement de la P85 (qui ne peut signaler
// que ce qu'un motif a repéré).
//
// La table est volontairement fermée et **non exportée** : les clés sont sans
// accent (la normalisation les retire), les formes ambiguës sont absentes —
// `mar` (mars / mardi), `jui`/`ju` (juin / juillet) — parce que deviner un mois
// serait pire que refuser la date.
// ---------------------------------------------------------------------------
const MOIS_EN_LETTRES: Record<string, number> = {
  janvier: 1, janv: 1, jan: 1, january: 1,
  fevrier: 2, fevr: 2, fev: 2, february: 2, feb: 2,
  // P92 — `mar` est accepté (anglais). La P86 l'écartait parce qu'il peut dire
  // « mardi », mais un jour de semaine ne se tient pas entre le quantième et
  // l'année : dans une date, `mar` est mars. `jui`/`ju` restent refusés (juin et
  // juillet s'abrègent tous deux ainsi en français ; l'anglais a `jun`/`jul`).
  mars: 3, march: 3, mar: 3,
  avril: 4, avr: 4, april: 4, apr: 4,
  mai: 5, may: 5,
  juin: 6, june: 6, jun: 6,
  juillet: 7, juil: 7, july: 7, jul: 7,
  aout: 8, august: 8, aug: 8,
  septembre: 9, sept: 9, september: 9, sep: 9,
  octobre: 10, oct: 10, october: 10,
  novembre: 11, nov: 11, november: 11,
  decembre: 12, dec: 12, december: 12,
};

/** Retire les accents pour comparer un nom de mois écrit à la française. */
function sansAccents(texte: string): string {
  return texte.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/** « FÉVR. » → 2 ; un mot inconnu ou ambigu → `null` (jamais un mois deviné). */
function numeroDeMois(mot: string): number | null {
  const cle = sansAccents(mot.toLowerCase()).replace(/\.+$/, "");
  return MOIS_EN_LETTRES[cle] ?? null;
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
 *   · `JJ/MM/AAAA`, `JJ-MM-AAAA`, `JJ.MM.AAAA`, avec année à 2 ou 4 chiffres ;
 *   · un mois **en lettres** (P86) : `15 mars 2026`, `1er février 26`,
 *     `le 31 déc. 2025`, `15-sept-2026` — mois français, plein ou abrégé,
 *     accents et casse indifférents ; et, depuis la P92, les mois **anglais**
 *     (`15 March 2026`, `Mar 15 2026`, `March 15, 2026`). Un mois sans jour
 *     (`mars 2026`) reste refusé — le quantième ne s'invente pas — mais il est
 *     lisible comme **période** par `parsePeriode`.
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

  // P92 — la forme anglaise met le mois devant : « March 15, 2026 », « Mar 15 2026 ».
  // Testée avant la forme française : elle commence par des lettres, la française
  // par un chiffre — aucune ne peut manger l'autre.
  m = /^([A-Za-zÀ-ÖØ-öø-ÿ]{3,10})\.?[ \t]+(\d{1,2})(?:st|nd|rd|th)?,?[ \t]+(\d{2}|\d{4})$/.exec(texte);
  if (m) {
    const mois = numeroDeMois(m[1]);
    if (mois === null) return null;
    const annee = m[3].length === 2 ? anneeSurDeuxChiffres(Number(m[3])) : Number(m[3]);
    return iso(annee, mois, Number(m[2]));
  }

  // P86 — « 15 mars 2026 », « 1er février 26 », « le 31 déc. 2025 ».
  // L'article `le` fait partie de la phrase de date, pas d'une devinette : il est
  // facultatif. Le nom du mois, lui, doit être connu — sinon `null`, et l'appelant
  // (OCR compris) dit qu'il n'a pas su lire.
  m = /^(?:le[ \t]+)?(\d{1,2})(?:er|ère|st|nd|rd|th)?[ \t\-./]+([A-Za-zÀ-ÖØ-öø-ÿ]{3,10})\.?[ \t\-./]+(\d{2}|\d{4})$/.exec(texte);
  if (m) {
    const mois = numeroDeMois(m[2]);
    if (mois === null) return null;
    const annee = m[3].length === 2 ? anneeSurDeuxChiffres(Number(m[3])) : Number(m[3]);
    return iso(annee, mois, Number(m[1]));
  }

  return null;
}

/**
 * P92 — Un mois sans quantième n'est pas une date : c'est une **période**.
 *
 * `parseDate` refuse « mars 2026 » à raison — une écriture se date d'un jour
 * précis, et l'on n'invente pas le 1er. Mais refuser sans le dire laissait
 * l'utilisateur devant un message faux (« date illisible ») pour une période
 * parfaitement lisible. `parsePeriode` lit donc la période, séparément, et les
 * appelants s'en servent pour **nommer ce qui manque** : le quantième.
 *
 * Reconnaît : `mars 2026`, `March 2026`, `1er mars 2026` (le jour est ignoré :
 * une période n'a pas de jour), `03/2026`, `3-2026`, `2026-03`, `2026/03`.
 * Rend `null` si le mois n'existe pas ou si le texte n'est pas une période.
 */
export function parsePeriode(value: unknown): { year: number; month: number } | null {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    return { year: value.getUTCFullYear(), month: value.getUTCMonth() + 1 };
  }
  const texte = String(value ?? "").trim().replace(/^(?:le[ \t]+)/i, "");
  if (!texte) return null;

  const compose = (annee: number, mois: number) =>
    Number.isFinite(annee) && annee >= 1900 && annee <= 2200 && mois >= 1 && mois <= 12 ? { year: annee, month: mois } : null;

  // « 2026-03 », « 2026/03 »
  let m = /^(\d{4})[-/.](\d{1,2})$/.exec(texte);
  if (m) return compose(Number(m[1]), Number(m[2]));

  // « 03/2026 », « 3-2026 », « 03.2026 »
  m = /^(\d{1,2})[-/.](\d{4})$/.exec(texte);
  if (m) return compose(Number(m[2]), Number(m[1]));

  // « mars 2026 », « March 2026 », « 1er mars 2026 » (le jour situe, il ne sert pas)
  m = /^(?:(\d{1,2})(?:er|ère|st|nd|rd|th)?[ \t]+)?([A-Za-zÀ-ÖØ-öø-ÿ]{3,10})\.?[ \t]+(\d{4})$/.exec(texte);
  if (m) {
    const mois = numeroDeMois(m[2]);
    if (mois === null) return null;
    // Un jour écrit mais impossible (« 32 mars 2026 », « 29 février 2025 ») n'est
    // pas une période : c'est une date fausse, et l'appelant doit le dire ainsi.
    if (m[1] && iso(Number(m[3]), mois, Number(m[1])) === null) return null;
    return compose(Number(m[3]), mois);
  }

  return null;
}
