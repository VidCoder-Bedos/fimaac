// P83 — l'audit des exports est un script Node (`scripts/dead-exports.mjs`) ;
// les tests le chargent pour vérifier que le dépôt n'a plus d'export mort. La
// déclaration ci-dessous ne décrit que ce que les tests consomment.
declare module "*/scripts/dead-exports.mjs" {
  export interface ExportAnalyse {
    fichier: string;
    nom: string;
    categorie: "mort" | "interne" | "tests" | "archive";
    interne: number;
    tests: number;
    lignes: number;
  }
  export interface CompteExports {
    total: number;
    vivant: number;
    mort: number;
    interne: number;
    tests: number;
    archive: number;
  }
  export function analyserExports(racine?: string): { resultat: ExportAnalyse[]; compte: CompteExports };
}
