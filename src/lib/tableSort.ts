// ============================================================================
// FIMAAC — Tri des tableaux, accessible et prévisible (P30)
//
// Constat d'audit (§D, point 12) : les tableaux ne se triaient pas au clavier —
// la plupart ne se triaient pas du tout, et les en-têtes n'exposaient aucun état
// (`aria-sort`). Sur une balance de plusieurs centaines de lignes, cela obligeait
// à trier « à l'œil » ou à exporter vers un tableur.
//
// Ici : une logique pure, donc testable — ordre stable, nombres comparés comme
// des nombres, textes selon la locale française (accents et casse ignorés),
// valeurs vides toujours en fin de liste quel que soit le sens.
// ============================================================================

export type SortDirection = "asc" | "desc";
export type SortState = { key: string; direction: SortDirection } | null;

/** Bascule : colonne nouvelle → croissant, même colonne → décroissant, puis retour à l'ordre d'origine. */
export function toggleSort(current: SortState, key: string): SortState {
  if (!current || current.key !== key) return { key, direction: "asc" };
  if (current.direction === "asc") return { key, direction: "desc" };
  return null;
}

/** Valeur `aria-sort` correspondant à l'état, pour l'en-tête concerné. */
export function ariaSort(state: SortState, key: string): "ascending" | "descending" | "none" {
  if (!state || state.key !== key) return "none";
  return state.direction === "asc" ? "ascending" : "descending";
}

const collator = new Intl.Collator("fr", { sensitivity: "base", numeric: true });

/** Une valeur « vide » ne se compare pas : elle passe à la fin, dans les deux sens. */
function isBlank(value: unknown): boolean {
  return value === null || value === undefined || value === "" ||
    (typeof value === "string" && value.trim() === "");
}

export function compareValues(a: unknown, b: unknown): number {
  const aBlank = isBlank(a);
  const bBlank = isBlank(b);
  if (aBlank && bBlank) return 0;
  if (aBlank) return 1;
  if (bBlank) return -1;

  if (typeof a === "number" && typeof b === "number") return a - b;

  const aNum = typeof a === "string" ? Number(a.replace(/\s/g, "").replace(",", ".")) : NaN;
  const bNum = typeof b === "string" ? Number(b.replace(/\s/g, "").replace(",", ".")) : NaN;
  if (!Number.isNaN(aNum) && !Number.isNaN(bNum) && a !== "" && b !== "") return aNum - bNum;

  if (typeof a === "boolean" && typeof b === "boolean") return Number(a) - Number(b);
  return collator.compare(String(a), String(b));
}

/**
 * Trie sans jamais modifier l'entrée. L'ordre d'origine est conservé pour les
 * valeurs égales (tri stable), et les vides restent en fin de liste même en
 * décroissant — sinon la première ligne d'un tri descendant serait toujours une
 * ligne sans donnée.
 */
export type RowComparator = (a: unknown, b: unknown) => number;

/**
 * P33 — Un **code** se compare comme un code, pas comme un nombre.
 *
 * `compareValues` lit les chiffres comme des nombres (« 601 » avant « 4011 »),
 * ce qui est le bon comportement pour un montant et le mauvais pour un plan
 * comptable, où l'ordre de lecture est `401` → `4011` → `601`. La comparaison
 * est donc strictement lexicographique, caractère par caractère.
 */
export function compareCodes(a: unknown, b: unknown): number {
  const left = String(a ?? "");
  const right = String(b ?? "");
  return left < right ? -1 : left > right ? 1 : 0;
}

/**
 * Trie sans jamais modifier l'entrée (tri stable, vides en fin).
 *
 * `comparators` permet de remplacer la comparaison **pour une colonne donnée**
 * sans toucher aux autres : c'est ainsi qu'une colonne de codes garde son ordre
 * de plan comptable pendant qu'une colonne de montants se compare en nombres.
 */
export function sortRows<T>(rows: readonly T[], state: SortState, valueOf: (row: T, key: string) => unknown, comparators: Record<string, RowComparator> = {}): T[] {
  if (!state) return [...rows];
  const factor = state.direction === "asc" ? 1 : -1;
  const compare = comparators[state.key] ?? compareValues;
  return rows
    .map((row, index) => ({ row, index }))
    .sort((left, right) => {
      const a = valueOf(left.row, state.key);
      const b = valueOf(right.row, state.key);
      // Les vides ne changent jamais de camp, quel que soit le sens demandé.
      if (isBlank(a) && !isBlank(b)) return 1;
      if (!isBlank(a) && isBlank(b)) return -1;
      const diff = compare(a, b) * factor;
      return diff !== 0 ? diff : left.index - right.index;
    })
    .map((x) => x.row);
}
