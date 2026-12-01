/**
 * P123 — La balance se coche, et un lot qui ne modifie rien emporte.
 *
 * La P96 a donné une sélection au journal, la P97 l'a publiée pour la palette.
 * La balance, elle, reste un tableau qu'on lit : on n'y valide rien, on n'y
 * rejette rien. Deux conséquences, écrites ici :
 *
 *   1. **le seul lot honnête sur une balance est un export** — un bouton
 *      « valider la sélection » y serait un mensonge : aucune ligne n'a d'état à
 *      changer ;
 *   2. **une sélection partiellement hors vue se dit** : cocher trois comptes
 *      puis filtrer la classe 4 laisse la sélection en mémoire (P96 : filtrer ne
 *      coche ni ne décoche rien), mais l'export ne peut emporter que les lignes
 *      affichées. La barre annonce donc « 3 cochés · 1 affiché », et les totaux
 *      sont ceux de ce qui part réellement.
 *
 * Le CSV suit la convention du dépôt : séparateur `;`, tout entre guillemets
 * (compatible Excel français), BOM ajouté à l'écriture.
 */

/** Une ligne de balance, réduite à ce qu'un export a besoin d'en savoir. */
interface LigneBalanceExport {
  code: string;
  label: string;
  debit: number;
  credit: number;
  soldeDebit: number;
  soldeCredit: number;
}

interface ResumeSelectionBalance {
  /** Comptes cochés en tout (y compris hors de la vue). */
  total: number;
  /** Comptes cochés **affichés** : ce que l'export emportera. */
  affiches: number;
  debit: number;
  credit: number;
  soldeDebit: number;
  soldeCredit: number;
}

/**
 * Ce que la sélection pèse : deux comptages (cochés / affichés) et les quatre
 * totaux **des lignes affichées** — jamais ceux des lignes cachées, qu'on ne
 * peut pas relire à l'écran.
 */
export function resumeSelectionBalance(
  selection: ReadonlySet<string>,
  lignes: readonly LigneBalanceExport[],
  codesAffiches: readonly string[],
): ResumeSelectionBalance {
  const visibles = new Set(codesAffiches.filter((c) => selection.has(c)));
  const resume: ResumeSelectionBalance = { total: selection.size, affiches: visibles.size, debit: 0, credit: 0, soldeDebit: 0, soldeCredit: 0 };
  for (const l of lignes) {
    if (!visibles.has(l.code)) continue;
    resume.debit += l.debit;
    resume.credit += l.credit;
    resume.soldeDebit += l.soldeDebit;
    resume.soldeCredit += l.soldeCredit;
  }
  return resume;
}

const ENTETE_BALANCE = ["Compte", "Libellé", "Débit", "Crédit", "Solde débiteur", "Solde créditeur"];
const cellule = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;

/**
 * Le contenu CSV d'une balance — en-tête seul si la liste est vide (un export
 * vide reste un fichier lisible, pas un fichier tronqué).
 */
export function csvBalance(lignes: readonly LigneBalanceExport[]): string {
  const entete = ENTETE_BALANCE.map(cellule).join(";");
  const corps = lignes.map((l) =>
    [l.code, l.label, l.debit, l.credit, l.soldeDebit, l.soldeCredit].map(cellule).join(";"),
  );
  return [entete, ...corps].join("\n");
}
