// ============================================================================
// FIMAAC — P194 : une langue se choisit, et un libellé se dit
//
// Promesse 2 : le produit n'existait qu'en français, et pas même par décision —
// par accident. Tous les libellés étaient écrits en dur, écran par écran. Ce lot
// pose la mécanique : un **catalogue typé**, une **langue choisie** et gardée
// dans le dossier, une bascule à l'écran, et une parité fr/en qui ne peut pas
// être oubliée (le type la vérifie, le test la mesure).
//
// Portée assumée : la navigation (sections et entrées des trois espaces) et les
// libellés du menu utilisateur. Les autres écrans restent en français : le reste
// est nommé dans `docs/PROMPT_P194_BASCULE_LANGUE.md`, avec sa mesure.
//
// Aucune fonction de ce module n'écrit en base.
// ============================================================================

export type Langue = "fr" | "en";

/** Les langues offertes, dans l'ordre du sélecteur. */
export const LANGUES: readonly Langue[] = ["fr", "en"];

/** Le nom de la langue **dans la langue** : « Français », « English ». */
export const NOM_LANGUE: Record<Langue, string> = {
  fr: "Français",
  en: "English",
};

/**
 * Le catalogue français — texte de référence.
 *
 * Une clé absente ici n'existe pas : `Cle` en découle, donc le catalogue
 * anglais ne peut pas en oublier une (le type le refuse à la compilation).
 */
const FR = {
  "section.pilotage": "Pilotage",
  "section.production": "Production",
  "section.gestion": "Gestion",
  "section.cloture": "Clôture & conformité",
  "section.intelligence": "Intelligence",
  "section.administration": "Administration",

  "nav.tableauDeBord": "Tableau de bord",
  "nav.entreprises": "Entreprises",
  "nav.missions": "Missions & tâches",
  "nav.obligations": "Centre des obligations",
  "nav.comptabilite": "Comptabilité",
  "nav.documents": "Documents & OCR",
  "nav.demandes": "Demandes & modèles",
  "nav.fiscalite": "Fiscalité",
  "nav.banque": "Banque & rapprochement",
  "nav.immobilisations": "Immobilisations",
  "nav.stocks": "Stocks",
  "nav.paie": "Paie & social",
  "nav.atelierEtats": "Atelier états financiers",
  "nav.atelierConformite": "Atelier conformité & cohérence",
  "nav.liasse": "Liasses fiscales GUDEF",
  "nav.etatsFinanciers": "États financiers",
  "nav.conformite": "Centre de conformité",
  "nav.rapports": "Rapports",
  "nav.assistant": "Assistant IA",
  "nav.facturation": "Facturation & plans",
  "nav.parametres": "Paramètres",

  "nav.accueil": "Accueil",
  "nav.mesDocuments": "Mes documents",
  "nav.centreDemandes": "Centre de demandes",
  "nav.mesEtats": "Mes états",
  "nav.factures": "Factures",

  "nav.vueEnsemble": "Vue d'ensemble",
  "nav.cabinets": "Cabinets",
  "nav.utilisateurs": "Utilisateurs",
  "nav.tarifsRevenus": "Tarifs & revenus",
  "nav.annonces": "Annonces",
  "nav.moteurReglementaire": "Moteur réglementaire",
  "nav.donneesPlateforme": "Données plateforme",
  "nav.journalAudit": "Journal d'audit",

  "shell.deconnexion": "Déconnexion",
  "shell.langue": "Langue de l'interface",
} as const;

export type Cle = keyof typeof FR;

/** Le catalogue anglais — même clés, à la compilation près. */
const EN: Record<Cle, string> = {
  "section.pilotage": "Steering",
  "section.production": "Production",
  "section.gestion": "Management",
  "section.cloture": "Closing & compliance",
  "section.intelligence": "Intelligence",
  "section.administration": "Administration",

  "nav.tableauDeBord": "Dashboard",
  "nav.entreprises": "Companies",
  "nav.missions": "Missions & tasks",
  "nav.obligations": "Obligation centre",
  "nav.comptabilite": "Bookkeeping",
  "nav.documents": "Documents & OCR",
  "nav.demandes": "Requests & templates",
  "nav.fiscalite": "Tax",
  "nav.banque": "Bank & reconciliation",
  "nav.immobilisations": "Fixed assets",
  "nav.stocks": "Inventory",
  "nav.paie": "Payroll & social",
  "nav.atelierEtats": "Statements workshop",
  "nav.atelierConformite": "Compliance & coherence workshop",
  "nav.liasse": "GUDEF tax packages",
  "nav.etatsFinanciers": "Financial statements",
  "nav.conformite": "Compliance centre",
  "nav.rapports": "Reports",
  "nav.assistant": "AI assistant",
  "nav.facturation": "Billing & plans",
  "nav.parametres": "Settings",

  "nav.accueil": "Home",
  "nav.mesDocuments": "My documents",
  "nav.centreDemandes": "Request centre",
  "nav.mesEtats": "My statements",
  "nav.factures": "Invoices",

  "nav.vueEnsemble": "Overview",
  "nav.cabinets": "Firms",
  "nav.utilisateurs": "Users",
  "nav.tarifsRevenus": "Pricing & revenue",
  "nav.annonces": "Announcements",
  "nav.moteurReglementaire": "Regulatory engine",
  "nav.donneesPlateforme": "Platform data",
  "nav.journalAudit": "Audit log",

  "shell.deconnexion": "Sign out",
  "shell.langue": "Interface language",
};

/**
 * Les deux catalogues, lisibles par la garde de parité.
 *
 * C'est une donnée, pas une fonction : la parité se vérifie en la **lisant**
 * (mêmes clés, aucune valeur vide), pas en croyant le type. `t()` ne passe pas
 * par ici — il lit `FR` / `EN` directement —, pour que cette table reste une
 * pièce d'audit et non un détour d'exécution.
 */
export const CATALOGUE: Record<Langue, Record<Cle, string>> = { fr: FR, en: EN };

/** La langue par défaut, quand rien n'est choisi ou que la valeur est inconnue. */
const LANGUE_DEFAUT: Langue = "fr";

/** Normalise une valeur venue du dossier, d'un import ou d'un formulaire. */
export function langueDepuis(valeur: unknown): Langue {
  return LANGUES.includes(valeur as Langue) ? (valeur as Langue) : LANGUE_DEFAUT;
}

/**
 * Le libellé d'une clé dans une langue.
 *
 * Le français est le **texte de référence** : si une traduction manquait malgré
 * le type (donnée importée, catalogue tronqué), on rend le français plutôt
 * qu'une clé technique à l'écran.
 */
export function t(cle: Cle, langue: Langue): string {
  const dans = langue === "en" ? EN : FR;
  return dans[cle] ?? FR[cle] ?? cle;
}
