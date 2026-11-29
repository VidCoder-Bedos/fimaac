// ============================================================================
// FIMAAC — Import d'écritures en lot (P41)
//
// Le registre (point 19) portait : « la **saisie en lot** (import d'écritures)
// ne passe pas encore par ce contrôle ». Il n'y avait en réalité **aucun**
// import d'écritures : un cabinet qui reprenait un dossier devait ressaisir
// chaque pièce à la main, ou passer par un script.
//
// Ce module lit un fichier délimité (une ligne = une ligne d'écriture), regroupe
// les lignes par **pièce** (date + numéro de pièce) et rend des écritures
// candidates, avec un **rapport** :
//   · un groupe non équilibré est refusé, pas corrigé ;
//   · une date illisible est refusée, pas devinée ;
//   · un compte inconnu du plan est refusé (le plan est la référence) ;
//   · un journal inconnu tombe en « OD » **avec un avertissement**.
//
// Le placement dans l'exercice n'est volontairement **pas** traité ici : il
// appartient à `resolveAccountingDate` (P9/P24), seule source de vérité, que
// l'action d'import appelle pour chaque pièce.
// ============================================================================

export interface EntryImportLine {
  accountId: string;
  label: string;
  debit: number;
  credit: number;
}

export interface EntryImportEntry {
  /** Date ISO AAAA-MM-JJ, validée. */
  date: string;
  /** Numéro de pièce, repris du fichier. */
  piece: string;
  /** Code journal tel que lu (vide si absent) : l'import le résout et le dit. */
  journal: string;
  reference: string;
  label: string;
  lines: EntryImportLine[];
  /** Lignes du fichier qui composent la pièce (numérotation humaine, 1-based). */
  rows: number[];
}

export interface EntryImportIssue {
  /** Numéro de ligne du fichier (1-based), 0 pour un problème global. */
  row: number;
  level: "error" | "warning";
  message: string;
}

export interface EntryImportResult {
  ok: boolean;
  entries: EntryImportEntry[];
  issues: EntryImportIssue[];
  /** Lignes lues (hors en-tête et hors lignes vides). */
  readRows: number;
  /** Totaux débit/crédit du fichier — sert à montrer l'équilibre global. */
  totals: { debit: number; credit: number };
}

/** Colonnes attendues, dans n'importe quel ordre (en-têtes reconnus). */
const HEADERS: Record<string, string[]> = {
  date: ["date", "dateecriture", "datepiece", "dateoperation"],
  piece: ["piece", "numeropiece", "nopiece", "ndepiece", "numero", "ecriture"],
  journal: ["journal", "codejournal", "jrn"],
  account: ["compte", "comptegeneral", "numero compte".replace(" ", ""), "codecompte", "account", "comptenumero"],
  label: ["libelle", "libelleligne", "intitule", "designation"],
  reference: ["reference", "ref", "piecejointe", "document"],
  entryLabel: ["libelleecriture", "libellepiece", "libelleoperation"],
  debit: ["debit", "mouvementdebit", "montantdebit"],
  credit: ["credit", "mouvementcredit", "montantcredit"],
};

function normalize(value: unknown): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

/** Devine le séparateur d'après les 20 premières lignes. */
export function detectDelimiter(text: string): string {
  const sample = text.replace(/^\uFEFF/, "").split(/\r?\n/).slice(0, 20).join("\n");
  const counts: Record<string, number> = {
    ";": (sample.match(/;/g) || []).length,
    ",": (sample.match(/,/g) || []).length,
    "\t": (sample.match(/\t/g) || []).length,
    "|": (sample.match(/\|/g) || []).length,
  };
  const best = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  return best[1] === 0 ? ";" : best[0];
}

/** Découpe en respectant les guillemets. */
export function splitRow(line: string, delimiter: string): string[] {
  const out: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === "\"") {
      if (quoted && line[i + 1] === "\"") { cell += "\""; i++; } else { quoted = !quoted; }
    } else if (ch === delimiter && !quoted) {
      out.push(cell.trim());
      cell = "";
    } else {
      cell += ch;
    }
  }
  out.push(cell.trim());
  return out;
}

/** Montant à la française ou à l'anglaise : 1 234,56 · 1,234.56 · (250) · -250. */
export function parseImportAmount(raw: unknown): number | null {
  const text = String(raw ?? "").trim();
  if (!text) return 0;
  let value = text.replace(/\s|\u00A0|\u202F/g, "").replace(/FCFA|XOF/gi, "");
  const negative = /^\(.*\)$/.test(value) || value.startsWith("-");
  value = value.replace(/[()]/g, "").replace(/^[-+]/, "");
  const lastComma = value.lastIndexOf(",");
  const lastDot = value.lastIndexOf(".");
  // Le séparateur décimal est celui qui apparaît en dernier et sépare 1 ou 2 chiffres.
  if (lastComma > lastDot && lastComma >= 0) {
    value = value.slice(0, lastComma).replace(/[.,]/g, "") + "." + value.slice(lastComma + 1);
  } else if (lastDot > lastComma && lastDot >= 0) {
    const decimals = value.length - lastDot - 1;
    value = decimals <= 2
      ? value.slice(0, lastDot).replace(/[.,]/g, "") + "." + value.slice(lastDot + 1)
      : value.replace(/[.,]/g, "");
  } else {
    value = value.replace(/[.,]/g, "");
  }
  if (!/^\d+(\.\d+)?$/.test(value)) return null;
  const n = Number(value);
  return negative ? -n : n;
}

/** Date : objet `Date` (cellule Excel), AAAA-MM-JJ, JJ/MM/AAAA ou JJ-MM-AAAA. */
export function parseImportDate(raw: unknown): string | null {
  if (raw instanceof Date) {
    if (Number.isNaN(raw.getTime())) return null;
    return iso(raw.getUTCFullYear(), raw.getUTCMonth() + 1, raw.getUTCDate());
  }
  const text = String(raw ?? "").trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text);
  if (m) return iso(Number(m[1]), Number(m[2]), Number(m[3]));
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(text);
  if (m) return iso(Number(m[3]), Number(m[2]), Number(m[1]));
  return null;
}

function iso(year: number, month: number, day: number): string | null {
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return null;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) return null; // 31 février
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export interface EntryImportOptions {
  /** Comptes du plan : un code absent est refusé (le plan est la référence). */
  accounts?: { code: string }[];
  /** Codes de journaux connus : un code inconnu bascule en « OD » avec avertissement. */
  journals?: { code: string }[];
}

/**
 * Lit un fichier délimité et rend les écritures candidates avec leur rapport.
 * Ne place rien dans l'exercice : c'est le rôle de l'action d'import.
 */
export function parseEntriesDelimited(text: string, opts: EntryImportOptions = {}): EntryImportResult {
  const clean = text.replace(/^\uFEFF/, "");
  const delimiter = detectDelimiter(clean);
  const grid = clean
    .split(/\r?\n/)
    .map((line) => splitRow(line, delimiter))
    .filter((row) => row.some((cell) => cell.trim() !== ""));
  return parseEntriesGrid(grid, opts);
}

/**
 * Même lecture, depuis une **grille** : c'est le chemin des classeurs
 * (`.xlsx`), où une cellule de date arrive en `Date` et un montant en nombre.
 */
export function parseEntriesGrid(grid: unknown[][], opts: EntryImportOptions = {}): EntryImportResult {
  const issues: EntryImportIssue[] = [];
  const rawRows = grid
    .map((row) => row.map((cell) => (cell instanceof Date ? cell : cell ?? "")))
    .filter((row) => row.some((cell) => String(cell).trim() !== ""));
  if (rawRows.length === 0) {
    return { ok: false, entries: [], issues: [{ row: 0, level: "error", message: "Fichier vide : aucune ligne à importer." }], readRows: 0, totals: { debit: 0, credit: 0 } };
  }

  // En-tête : la première ligne qui nomme au moins trois colonnes connues.
  const headerCells = rawRows[0].map((cell) => normalize(cell));
  const detected = (Object.keys(HEADERS) as (keyof typeof HEADERS)[])
    .map((key) => ({ key, index: headerCells.findIndex((h) => HEADERS[key].includes(h)) }))
    .filter((c) => c.index >= 0);
  const hasHeader = detected.length >= 3;
  const col = (key: keyof typeof HEADERS): number => detected.find((d) => d.key === key)?.index ?? -1;

  if (!hasHeader) {
    issues.push({ row: 1, level: "error", message: "En-tête illisible : attendez au moins les colonnes Date, Pièce, Compte, Débit et Crédit." });
    return { ok: false, entries: [], issues, readRows: rawRows.length, totals: { debit: 0, credit: 0 } };
  }
  if (col("debit") < 0 || col("credit") < 0) {
    issues.push({ row: 1, level: "error", message: "Colonnes Débit et Crédit attendues : sans elles, une écriture ne peut pas être équilibrée." });
  }
  if (col("account") < 0) {
    issues.push({ row: 1, level: "error", message: "Colonne Compte attendue." });
  }

  const knownAccounts = opts.accounts ? new Set(opts.accounts.map((a) => a.code.replace(/0+$/, "") || a.code)) : null;
  const knownJournals = opts.journals ? new Set(opts.journals.map((j) => j.code.toUpperCase())) : null;
  const accountOk = (code: string): boolean => {
    if (!knownAccounts) return true;
    if (knownAccounts.has(code) || knownAccounts.has(code.replace(/0+$/, ""))) return true;
    // Tolérance : un sous-compte inconnu d'un collectif connu (4011 vs 401) passe.
    for (let len = code.length - 1; len >= 3; len--) if (knownAccounts.has(code.slice(0, len))) return true;
    return false;
  };

  const groups = new Map<string, EntryImportEntry>();
  const warnedJournals = new Set<string>();
  let readRows = 0;
  const totals = { debit: 0, credit: 0 };

  for (let i = hasHeader ? 1 : 0; i < rawRows.length; i++) {
    const rowNumber = i + 1;
    const cells = rawRows[i];
    const pick = (key: keyof typeof HEADERS): string => {
      const index = col(key);
      if (index < 0) return "";
      const cell = cells[index];
      return cell instanceof Date ? cell.toISOString().slice(0, 10) : String(cell ?? "");
    };

    const date = parseImportDate(cells[col("date")] ?? "");
    const piece = pick("piece") || `L${rowNumber}`;
    const account = pick("account").replace(/\s/g, "");
    const label = pick("label") || pick("entryLabel") || `Ligne ${rowNumber}`;
    const debit = parseImportAmount(pick("debit"));
    const credit = parseImportAmount(pick("credit"));

    if (!date) { issues.push({ row: rowNumber, level: "error", message: `Date illisible « ${pick("date")} » — refusée, jamais devinée.` }); continue; }
    if (!account) { issues.push({ row: rowNumber, level: "error", message: "Compte manquant." }); continue; }
    if (debit === null || credit === null || debit < 0 || credit < 0) {
      issues.push({ row: rowNumber, level: "error", message: `Montant illisible (débit « ${pick("debit")} », crédit « ${pick("credit")} »).` });
      continue;
    }
    if (debit === 0 && credit === 0) { issues.push({ row: rowNumber, level: "error", message: "Ligne à zéro : elle n'apporte rien et masque une saisie incomplète." }); continue; }
    if (!accountOk(account)) { issues.push({ row: rowNumber, level: "error", message: `Compte ${account} absent du plan comptable.` }); continue; }

    readRows += 1;
    totals.debit += debit;
    totals.credit += credit;

    // Le journal est conservé tel quel : c'est l'action d'import qui le résout
    // (exact, puis journal des opérations diverses, puis premier journal) et qui
    // dit lequel a été retenu. Réécrire ici en « OD » mentirait sur le journal.
    const journal = pick("journal").toUpperCase();
    if (knownJournals && journal && !knownJournals.has(journal) && !warnedJournals.has(`${piece}|${journal}`)) {
      warnedJournals.add(`${piece}|${journal}`);
      issues.push({ row: rowNumber, level: "warning", message: `Journal « ${journal} » inconnu du dossier : la pièce ${piece} sera rattachée au journal des opérations diverses.` });
    }

    const key = `${date}|${piece}`;
    const existing = groups.get(key);
    if (existing) {
      existing.lines.push({ accountId: account, label, debit, credit });
      existing.rows.push(rowNumber);
    } else {
      groups.set(key, {
        date, piece, journal,
        reference: pick("reference") || piece,
        label: pick("entryLabel") || pick("label") || `Pièce ${piece}`,
        lines: [{ accountId: account, label, debit, credit }],
        rows: [rowNumber],
      });
    }
  }

  // Contrôle d'équilibre, pièce par pièce.
  const entries: EntryImportEntry[] = [];
  for (const entry of groups.values()) {
    const debit = entry.lines.reduce((s, l) => s + l.debit, 0);
    const credit = entry.lines.reduce((s, l) => s + l.credit, 0);
    const ecart = Math.round((debit - credit) * 100) / 100;
    const first = entry.rows[0];
    if (entry.lines.length < 2) {
      issues.push({ row: first, level: "error", message: `Pièce ${entry.piece} : une seule ligne — une écriture en compte deux au minimum.` });
      continue;
    }
    if (ecart !== 0) {
      issues.push({ row: first, level: "error", message: `Pièce ${entry.piece} : déséquilibrée de ${ecart.toFixed(2)} (débit ${debit.toFixed(2)} / crédit ${credit.toFixed(2)}).` });
      continue;
    }
    entries.push(entry);
  }

  const errors = issues.filter((i) => i.level === "error").length;
  if (entries.length === 0) {
    issues.push({ row: 0, level: "error", message: errors > 0 ? "Aucune pièce importable : corriger le fichier puis réessayer." : "Aucune pièce trouvée dans le fichier." });
  }

  return {
    ok: entries.length > 0,
    entries,
    issues,
    readRows,
    totals: { debit: Math.round(totals.debit * 100) / 100, credit: Math.round(totals.credit * 100) / 100 },
  };
}
