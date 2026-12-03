/**
 * P142 — Le plan comptable se coche, et le lot emporte les comptes choisis.
 *
 * Dernier grand tableau de Comptabilité sans sélection (après le journal P96, la
 * balance P123 et les tiers P139). Ici, deux précautions propres au plan :
 *
 *   1. **ce qui est replié n'est pas sélectionnable** : les comptes sont rangés
 *      en classes dépliables, et `comptesAffiches` dit exactement ce que l'écran
 *      montre — c'est cette liste qui définit le lot, jamais `accounts` ;
 *   2. **le lot honnête est un export** : un compte ne se valide pas, ne se
 *      rejette pas, et ne se supprime pas. On emporte donc un CSV, et la barre
 *      dit ce qu'il contient — imputables, titres, classes concernées.
 *
 * Le CSV suit la convention du dépôt : séparateur `;`, tout entre guillemets.
 */

/** Un compte réduit à ce qu'un export et une barre ont besoin d'en savoir. */
interface LigneCompteExport {
  code: string;
  label: string;
  classe: number;
  /** Sens du solde normal, tel qu'il se lit à l'écran. */
  sens: "Débit" | "Crédit";
  imputable: boolean;
}

interface ResumeSelectionComptes {
  /** Comptes cochés en tout (y compris hors de la vue). */
  total: number;
  /** Comptes cochés **affichés** : ce que l'export emportera. */
  affiches: number;
  imputables: number;
  titres: number;
  /** Classes représentées dans ce qui part, triées. */
  classes: number[];
}

export function resumeSelectionComptes(
  selection: ReadonlySet<string>,
  comptes: readonly LigneCompteExport[],
  codesAffiches: readonly string[],
): ResumeSelectionComptes {
  const visibles = new Set(codesAffiches.filter((c) => selection.has(c)));
  const resume: ResumeSelectionComptes = { total: selection.size, affiches: visibles.size, imputables: 0, titres: 0, classes: [] };
  const classes = new Set<number>();
  for (const c of comptes) {
    if (!visibles.has(c.code)) continue;
    if (c.imputable) resume.imputables += 1;
    else resume.titres += 1;
    classes.add(c.classe);
  }
  resume.classes = [...classes].sort((a, b) => a - b);
  return resume;
}

const ENTETE_COMPTES = ["Compte", "Libellé", "Classe", "Sens", "Imputable"];
const cellule = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;

/** Le contenu CSV d'une sélection de comptes — en-tête seul si la liste est vide. */
export function csvComptes(lignes: readonly LigneCompteExport[]): string {
  const entete = ENTETE_COMPTES.map(cellule).join(";");
  const corps = lignes.map((l) =>
    [l.code, l.label, l.classe, l.sens, l.imputable ? "Oui" : "Non"].map(cellule).join(";"),
  );
  return [entete, ...corps].join("\n");
}
