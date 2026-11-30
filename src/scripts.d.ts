// P83 — l'audit des exports est un script Node (`scripts/dead-exports.mjs`) ;
// les tests le chargent pour vérifier que le dépôt n'a plus d'export mort.
// P88 — même chose pour l'audit des noms accessibles (`scripts/audit-aria.mjs`).
// La déclaration ci-dessous ne décrit que ce que les tests consomment.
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
declare module "*/scripts/audit-aria.mjs" {
  export interface AnomalieAria {
    fichier: string;
    ligne: number;
    type: "controle" | "bouton" | "image";
    extrait: string;
  }
  export interface CompteAria {
    controles: number;
    boutons: number;
    images: number;
  }
  export function auditerNomsAccessibles(racine?: string): { anomalies: AnomalieAria[]; compte: CompteAria };
}

