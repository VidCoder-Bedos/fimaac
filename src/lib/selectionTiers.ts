/**
 * P139 — Le plan des tiers se coche, et le lot dit ce qu'il emporte.
 *
 * Même règle qu'à la balance (P123) : la sélection vit dans l'écran, porte sur
 * les lignes **affichées**, et une sélection partiellement hors vue se dit au
 * lieu d'être emportée en silence. Deux différences, propres aux tiers :
 *
 *   1. une fiche a un **type** (client / fournisseur) : la barre les compte
 *      séparément, parce qu'un lot qui mélange les deux n'appelle pas le même
 *      geste ;
 *   2. une fiche porte un **solde** : la barre l'additionne, et c'est le solde
 *      des fiches affichées, jamais celui des fiches cachées.
 *
 * Le CSV suit la convention du dépôt : séparateur `;`, tout entre guillemets.
 */

/** Une fiche tiers, réduite à ce qu'un export et une barre ont besoin d'en savoir. */
interface LigneTiersExport {
  id: string;
  code: string;
  name: string;
  type: "customer" | "supplier";
  collective: string;
  nif: string;
  pays: string;
  paymentTerms: string;
  creditLimit: number;
  solde: number;
}

interface ResumeSelectionTiers {
  /** Fiches cochées en tout (y compris hors de la vue). */
  total: number;
  /** Fiches cochées **affichées** : ce que le lot emportera. */
  affiches: number;
  clients: number;
  fournisseurs: number;
  solde: number;
}

export function resumeSelectionTiers(
  selection: ReadonlySet<string>,
  lignes: readonly LigneTiersExport[],
  idsAffiches: readonly string[],
): ResumeSelectionTiers {
  const visibles = new Set(idsAffiches.filter((id) => selection.has(id)));
  const resume: ResumeSelectionTiers = { total: selection.size, affiches: visibles.size, clients: 0, fournisseurs: 0, solde: 0 };
  for (const l of lignes) {
    if (!visibles.has(l.id)) continue;
    if (l.type === "customer") resume.clients += 1;
    else resume.fournisseurs += 1;
    resume.solde += l.solde;
  }
  return resume;
}

const ENTETE_TIERS = ["Code", "Nom", "Type", "Collectif", "NIF", "Pays", "Conditions", "Plafond crédit", "Solde"];
const cellule = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;

/** Le contenu CSV d'une sélection de fiches — en-tête seul si la liste est vide. */
export function csvTiers(lignes: readonly LigneTiersExport[]): string {
  const entete = ENTETE_TIERS.map(cellule).join(";");
  const corps = lignes.map((l) =>
    [
      l.code,
      l.name,
      l.type === "customer" ? "Client" : "Fournisseur",
      l.collective,
      l.nif,
      l.pays,
      l.paymentTerms,
      l.creditLimit,
      l.solde,
    ]
      .map(cellule)
      .join(";"),
  );
  return [entete, ...corps].join("\n");
}
