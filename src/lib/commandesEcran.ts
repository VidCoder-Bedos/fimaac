// ============================================================================
// FIMAAC — La palette part de l'écran où je suis (P95)
//
// La P19 a livré une palette qui sait **aller quelque part** et **agir** — mais
// ses 18 commandes sont les mêmes partout : depuis Comptabilité, « balance »
// renvoie à la page Comptabilité, pas à l'onglet Balance qu'on cherchait, et il
// faut ensuite viser l'onglet à la souris. Les onglets vivent pourtant dans
// l'URL depuis la P92 : les commandes de l'écran courant n'ont donc rien à
// inventer, elles n'ont qu'à **dire des liens qui existent déjà**.
//
// D'où le champ `fichier` : chaque commande contextuelle déclare l'écran qui
// honore son lien profond, et le test lit cette source pour vérifier que
// l'onglet visé y est bien déclaré. Un `?onglet=` tapé de mémoire ne passe pas.
// ============================================================================

import type { Command } from "./commands";

/**
 * Une commande propre à un écran, adossée à un lien profond réel : soit un
 * onglet déclaré (`?onglet=`), soit une **intention** consommée par l'écran
 * (`?televerser=1` → `useIntention("televerser", …)`). P102 : la palette ne
 * s'arrête plus aux écrans à onglets.
 */
interface CommandeEcran {
  id: string;
  label: string;
  /** Destination complète, `?onglet=` ou `?<intention>=1` inclus. */
  to: string;
  /** Fichier de l'écran qui honore le lien : sert de preuve au test. */
  fichier: string;
  keywords?: string;
}

/** Libellé de la section ajoutée à la palette. */
const GROUPE_ECRAN = "Depuis cet écran";
export const GROUPE_RECENTS = "Récents";


interface Ecran {
  /** Préfixe de route (sans le `#`, react-router en HashRouter). */
  route: string;
  /** Ce que l'écran fait, pour l'indice affiché à droite dans la palette. */
  nom: string;
  commandes: CommandeEcran[];
}

/**
 * Les neuf écrans à onglets. Chaque `to` n'utilise que des paramètres déjà lus
 * par l'écran visé (`?onglet=` depuis la P92, `?nouvelle=1` depuis la P95).
 */
const ECRANS: Ecran[] = [
  {
    route: "/app/comptabilite",
    nom: "Comptabilité",
    commandes: [
      { id: "ecr-new-entry", label: "Saisir une écriture", to: "/app/comptabilite?onglet=entries&nouvelle=1", fichier: "src/pages/Accounting.tsx", keywords: "nouvelle creer enregistrer journal" },
      { id: "ecr-tiers", label: "Tiers", to: "/app/comptabilite?onglet=tiers", fichier: "src/pages/Accounting.tsx", keywords: "clients fournisseurs incoherents" },
      { id: "ecr-balance", label: "Balance générale", to: "/app/comptabilite?onglet=balance", fichier: "src/pages/Accounting.tsx", keywords: "soldes controle" },
      { id: "ecr-lettrage", label: "Lettrage des comptes", to: "/app/comptabilite?onglet=lettrage", fichier: "src/pages/Accounting.tsx", keywords: "rapprocher pointer" },
      { id: "ecr-balance-import", label: "Importer une balance", to: "/app/liasse?onglet=univ", fichier: "src/pages/Liasse.tsx", keywords: "excel modele n n-1" },
    ],
  },
  {
    route: "/app/liasse",
    nom: "Liasse fiscale",
    commandes: [
      { id: "ecr-liasse-univ", label: "Import universel", to: "/app/liasse?onglet=univ", fichier: "src/pages/Liasse.tsx", keywords: "balance excel" },
      { id: "ecr-liasse-checks", label: "Contrôles de base", to: "/app/liasse?onglet=checks", fichier: "src/pages/Liasse.tsx", keywords: "verifier coherence" },
      { id: "ecr-liasse-coherence", label: "Cohérence SYSCOHADA", to: "/app/liasse?onglet=coherence", fichier: "src/pages/Liasse.tsx", keywords: "syscohada controles croises" },
      { id: "ecr-liasse-tafire", label: "TAFIRE", to: "/app/liasse?onglet=tafire", fichier: "src/pages/Liasse.tsx", keywords: "flux tresorerie" },
      { id: "ecr-liasse-notes", label: "Notes annexes", to: "/app/liasse?onglet=notes", fichier: "src/pages/Liasse.tsx", keywords: "annexes" },
    ],
  },
  {
    route: "/app/fiscalite",
    nom: "Fiscalité",
    commandes: [
      { id: "ecr-tax-calc", label: "Calculs", to: "/app/fiscalite?onglet=calc", fichier: "src/pages/Tax.tsx", keywords: "is resultat" },
      { id: "ecr-tax-tva", label: "Grille TVA", to: "/app/fiscalite?onglet=tva", fichier: "src/pages/Tax.tsx", keywords: "tva collectee deductible" },
      { id: "ecr-tax-controles", label: "Contrôles fiscaux", to: "/app/fiscalite?onglet=controles", fichier: "src/pages/Tax.tsx", keywords: "anomalies" },
      { id: "ecr-tax-deadlines", label: "Échéances & déclarations", to: "/app/fiscalite?onglet=deadlines", fichier: "src/pages/Tax.tsx", keywords: "declarer ait" },
    ],
  },
  {
    route: "/app/etats-financiers",
    nom: "États financiers",
    commandes: [
      { id: "ecr-etats-result", label: "Compte de résultat", to: "/app/etats-financiers?onglet=result", fichier: "src/pages/Financials.tsx" },
      { id: "ecr-etats-bilan", label: "Bilan synthétique", to: "/app/etats-financiers?onglet=bilan", fichier: "src/pages/Financials.tsx" },
      { id: "ecr-etats-closing", label: "Assistant de clôture", to: "/app/etats-financiers?onglet=closing", fichier: "src/pages/Financials.tsx", keywords: "cloturer" },
      { id: "ecr-etats-fec", label: "Export FEC", to: "/app/rapports?onglet=fec", fichier: "src/pages/Financials.tsx", keywords: "fichier ecritures comptables" },
    ],
  },
  {
    route: "/app/rapports",
    nom: "Éditions et exports",
    commandes: [
      { id: "ecr-rap-aux", label: "Grand livre auxiliaire", to: "/app/rapports?onglet=aux", fichier: "src/pages/Financials.tsx", keywords: "tiers" },
      { id: "ecr-rap-aged", label: "Balance âgée", to: "/app/rapports?onglet=aged", fichier: "src/pages/Financials.tsx", keywords: "encours retard" },
      { id: "ecr-rap-eche", label: "Échéancier", to: "/app/rapports?onglet=eche", fichier: "src/pages/Financials.tsx", keywords: "a payer a recevoir" },
      { id: "ecr-rap-fec", label: "Export FEC", to: "/app/rapports?onglet=fec", fichier: "src/pages/Financials.tsx", keywords: "fichier ecritures" },
    ],
  },
  {
    route: "/app/obligations",
    nom: "Obligations",
    commandes: [
      { id: "ecr-obl-mat", label: "Matrice des obligations", to: "/app/obligations?onglet=matrix", fichier: "src/pages/Obligations.tsx", keywords: "echeances" },
      { id: "ecr-obl-cal", label: "Calendrier", to: "/app/obligations?onglet=calendar", fichier: "src/pages/Obligations.tsx" },
      { id: "ecr-obl-legal", label: "Calendrier légal", to: "/app/obligations?onglet=legal", fichier: "src/pages/Obligations.tsx", keywords: "feries prorogation" },
    ],
  },
  {
    route: "/app/conformite",
    nom: "Conformité",
    commandes: [
      { id: "ecr-conf-c1", label: "Contrôles C1…C9", to: "/app/conformite?onglet=coherence", fichier: "src/pages/ConformityWorkshop.tsx" },
      { id: "ecr-conf-anom", label: "Anomalies ouvertes", to: "/app/conformite?onglet=anomalies", fichier: "src/pages/ConformityWorkshop.tsx", keywords: "issues" },
      { id: "ecr-conf-norm", label: "Plan normatif", to: "/app/conformite?onglet=normatif", fichier: "src/pages/ConformityWorkshop.tsx" },
    ],
  },
  {
    route: "/app/atelier-etats",
    nom: "Atelier des états",
    commandes: [
      { id: "ecr-atl-bal", label: "Balances de l'atelier", to: "/app/atelier-etats?onglet=balances", fichier: "src/pages/StatementsWorkshop.tsx" },
      { id: "ecr-atl-ctrl", label: "Contrôles de l'atelier", to: "/app/atelier-etats?onglet=controles", fichier: "src/pages/StatementsWorkshop.tsx" },
    ],
  },
  {
    // P102 — les écrans sans onglets : leurs gestes n'ont pas d'onglet, mais ils
    // ont une intention (`?televerser=1`…), consommée par `useIntention`.
    route: "/app/documents",
    nom: "Documents",
    commandes: [
      { id: "ecr-doc-upload", label: "Téléverser une pièce", to: "/app/documents?televerser=1", fichier: "src/pages/Documents.tsx", keywords: "ajouter import fichier scanner" },
      { id: "ecr-doc-classer", label: "Pièces à classer", to: "/app/documents?a_classer=1", fichier: "src/pages/Documents.tsx", keywords: "inbox non classe" },
      { id: "ecr-doc-demande", label: "Demander une pièce au client", to: "/app/demandes?onglet=docs", fichier: "src/pages/Requests.tsx", keywords: "relance manquante" },
    ],
  },
  {
    route: "/app/banque",
    nom: "Banque",
    commandes: [
      { id: "ecr-banque-tx", label: "Saisir une transaction", to: "/app/banque?saisir=1", fichier: "src/pages/Operations.tsx", keywords: "releve operation" },
      { id: "ecr-banque-regles", label: "Règles de rapprochement", to: "/app/banque?regles=1", fichier: "src/pages/Operations.tsx", keywords: "automatique pointage" },
    ],
  },
  {
    route: "/app/immobilisations",
    nom: "Immobilisations",
    commandes: [
      { id: "ecr-immo-new", label: "Nouvelle immobilisation", to: "/app/immobilisations?nouvelle=1", fichier: "src/pages/Operations.tsx", keywords: "actif amortissement" },
    ],
  },
  {
    route: "/app/stocks",
    nom: "Stocks",
    commandes: [
      { id: "ecr-stock-new", label: "Nouvel article", to: "/app/stocks?nouveau=1", fichier: "src/pages/Operations.tsx", keywords: "inventaire valorisation" },
    ],
  },
  {
    route: "/app/paie",
    nom: "Paie",
    commandes: [
      { id: "ecr-paie-taux", label: "Paramétrer les taux de paie", to: "/app/paie?taux=1", fichier: "src/pages/Operations.tsx", keywords: "cnss amu irpp bareme" },
    ],
  },
  {
    route: "/app/entreprises",
    nom: "Entreprises",
    commandes: [
      { id: "ecr-societe-new", label: "Nouvelle entreprise", to: "/app/entreprises?nouvelle=1", fichier: "src/pages/Companies.tsx", keywords: "dossier client creer" },
    ],
  },
  {
    route: "/app/demandes",
    nom: "Demandes",
    commandes: [
      { id: "ecr-dem-docs", label: "Demandes documentaires", to: "/app/demandes?onglet=docs", fichier: "src/pages/Requests.tsx", keywords: "pieces client" },
      { id: "ecr-dem-tpl", label: "Mes modèles", to: "/app/demandes?onglet=templates", fichier: "src/pages/Requests.tsx" },
      { id: "ecr-dem-tax", label: "Paiements fiscaux", to: "/app/demandes?onglet=tax", fichier: "src/pages/Requests.tsx" },
    ],
  },
  // P110 — le registre laissait « l'assistant IA et les paramètres n'ont pas de
  // geste à proposer ». L'agent est une sous-vue adressable (`?onglet=`), et le
  // geste utile de l'assistant — écrire une question — a son intention.
  {
    route: "/app/ia",
    nom: "Assistant IA",
    commandes: [
      { id: "ecr-ia-assistant", label: "Assistant FIMAAC", to: "/app/ia?onglet=assistant", fichier: "src/pages/AIAssistant.tsx", keywords: "aide generale" },
      { id: "ecr-ia-accountant", label: "AI Accountant", to: "/app/ia?onglet=accountant", fichier: "src/pages/AIAssistant.tsx", keywords: "operations comptables" },
      { id: "ecr-ia-tax", label: "AI Tax", to: "/app/ia?onglet=tax", fichier: "src/pages/AIAssistant.tsx", keywords: "tva is fiscalite" },
      { id: "ecr-ia-auditor", label: "AI Auditor", to: "/app/ia?onglet=auditor", fichier: "src/pages/AIAssistant.tsx", keywords: "anomalies controle" },
      { id: "ecr-ia-reporting", label: "AI Reporting", to: "/app/ia?onglet=reporting", fichier: "src/pages/AIAssistant.tsx", keywords: "etats financiers" },
      { id: "ecr-ia-document", label: "AI Document", to: "/app/ia?onglet=document", fichier: "src/pages/AIAssistant.tsx", keywords: "pieces lecture" },
      { id: "ecr-ia-demander", label: "Poser une question à l'assistant", to: "/app/ia?demander=1", fichier: "src/pages/AIAssistant.tsx", keywords: "question ecrire chat" },
    ],
  },
  {
    route: "/app/parametres",
    nom: "Paramètres",
    commandes: [
      { id: "ecr-par-profil", label: "Profil utilisateur", to: "/app/parametres?onglet=profile", fichier: "src/pages/Settings.tsx", keywords: "compte email" },
      { id: "ecr-par-securite", label: "Sécurité du compte", to: "/app/parametres?onglet=security", fichier: "src/pages/Settings.tsx", keywords: "mot de passe 2fa" },
      { id: "ecr-par-org", label: "Organisation", to: "/app/parametres?onglet=org", fichier: "src/pages/Settings.tsx", keywords: "cabinet nif politique tiers" },
      { id: "ecr-par-donnees", label: "Sauvegarde des données", to: "/app/parametres?onglet=data", fichier: "src/pages/Settings.tsx", keywords: "export import json sauvegarde" },
    ],
  },
];

/** Toutes les commandes contextuelles, à plat (le test les vérifie une à une). */
export const COMMANDES_ECRAN: CommandeEcran[] = ECRANS.flatMap((e) => e.commandes);

/**
 * Route de l'écran courant : le préfixe le plus long de la table, pour que
 * `/app/entreprises/c-1` reste « Entreprises » et que `/app/comptabilite` ne
 * soit pas confondu avec un futur `/app/comptabilite-x`.
 */
function routeEcran(pathname: string): string | null {
  const chemin = pathname.split("?")[0].replace(/\/+$/, "") || "/";
  let trouve: string | null = null;
  for (const e of ECRANS) {
    if (chemin === e.route || chemin.startsWith(e.route + "/")) {
      if (!trouve || e.route.length > trouve.length) trouve = e.route;
    }
  }
  return trouve;
}

/** Les commandes de l'écran courant, ou `[]` quand l'écran n'en déclare pas. */
export function commandesDeLEcran(pathname: string): Command[] {
  const route = routeEcran(pathname);
  if (!route) return [];
  const ecran = ECRANS.find((e) => e.route === route);
  if (!ecran) return [];
  return ecran.commandes.map((c) => ({
    id: c.id,
    label: c.label,
    group: GROUPE_ECRAN,
    hint: ecran.nom,
    to: c.to,
    keywords: c.keywords,
  }));
}

/** Nom de l'écran courant, pour l'en-tête de la section. */
export function nomEcran(pathname: string): string | null {
  const route = routeEcran(pathname);
  return route ? (ECRANS.find((e) => e.route === route)?.nom ?? null) : null;
}
