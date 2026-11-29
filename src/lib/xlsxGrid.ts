// ============================================================================
// FIMAAC — Extraction d'une feuille ExcelJS en grille de valeurs brutes (P42)
//
// Une seule implémentation. Elle vivait dans `liasse.ts` pour l'import de
// balance ; l'import d'écritures a besoin de la même chose. Un classeur lu de
// deux façons finit toujours par donner deux résultats différents.
//
// Les valeurs peuvent être : primitives, formules (`{ result }`), texte enrichi
// (`{ richText }`), dates (`Date`) — c'est aux lecteurs de décider quoi en faire.
// ============================================================================

/** Ce dont l'extraction a besoin d'une feuille ExcelJS — structurel, pas nominal. */
export interface SheetLike {
  rowCount: number;
  columnCount: number;
  getRow(row: number): { getCell(col: number): { value: unknown } };
}

/** Convertit une feuille en grille de valeurs brutes (lignes de cellules). */
export function sheetToGrid(ws: SheetLike): unknown[][] {
  const grid: unknown[][] = [];
  for (let r = 1; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const cells: unknown[] = [];
    for (let c = 1; c <= ws.columnCount; c++) {
      const raw = row.getCell(c).value;
      const text = (raw as { text?: string } | null)?.text;
      if (text !== undefined) {
        cells.push(text);
      } else if (raw && typeof raw === "object" && "result" in (raw as object)) {
        cells.push((raw as { result?: unknown }).result ?? "");
      } else if (raw && typeof raw === "object" && "richText" in (raw as object)) {
        cells.push((raw as { richText: { text: string }[] }).richText.map((t) => t.text).join(""));
      } else {
        cells.push(raw ?? "");
      }
    }
    grid.push(cells);
  }
  return grid;
}

/** Une grille est-elle complètement vide ? (classeur d'une feuille vide) */
export function gridIsEmpty(grid: unknown[][]): boolean {
  return grid.every((row) => row.every((cell) => String(cell ?? "").trim() === ""));
}

export interface WorkbookGridResult {
  ok: boolean;
  grid: unknown[][];
  /** Nom de la feuille lue (la première). */
  sheet: string;
  error?: string;
}

/**
 * Lit la **première feuille** d'un classeur `.xlsx` et la rend en grille.
 * L'import ExcelJS est dynamique : un écran qui n'importe pas de classeur ne
 * paie pas la bibliothèque.
 */
export async function readWorkbookGrid(file: File): Promise<WorkbookGridResult> {
  try {
    const { loadXlsxSafe } = await import("./xlsx-sanitizer");
    const wb = await loadXlsxSafe(file);
    const ws = wb.worksheets[0];
    if (!ws) return { ok: false, grid: [], sheet: "", error: "Le classeur ne contient aucune feuille." };
    const grid = sheetToGrid(ws as unknown as SheetLike);
    if (gridIsEmpty(grid)) return { ok: false, grid, sheet: ws.name, error: `La feuille « ${ws.name} » est vide.` };
    return { ok: true, grid, sheet: ws.name };
  } catch (err) {
    return { ok: false, grid: [], sheet: "", error: `Lecture du classeur impossible : ${String((err as Error)?.message ?? err)}` };
  }
}
