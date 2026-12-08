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

  // P196 — le portail client : ses libellés, du premier au dernier.
  "portail.bienvenue": "Bienvenue",
  "portail.sousTitre": "Portail client FIMAAC",
  "portail.mesDemandes": "Mes demandes",
  "portail.enCours": "En cours",
  "portail.piecesAFournir": "Pièces à fournir",
  "portail.echeances": "Échéances",
  "portail.bandeauTitre": "Besoin d'un acte ou d'un document ?",
  "portail.bandeauTexte": "Déposez vos pièces ou créez une demande depuis l'onglet Demandes.",
  "portail.mesDocuments": "Mes documents",
  "portail.deposezPieces": "Déposez vos pièces justificatives",
  "portail.televerser": "Téléverser",
  "portail.glissez": "Cliquez ou glissez vos fichiers",
  "portail.centreDemandes": "Centre de demandes",
  "portail.centreSousTitre": "demandes du cabinet, mes demandes & formalités",
  "portail.demandesCabinet": "Demandes du cabinet",
  "portail.nouvelleDemande": "Nouvelle demande",
  "portail.demandesCabinetSousTitre": "Pièces demandées par votre cabinet — téléversez vos documents",
  "portail.periode": "Période",
  "portail.echeance": "échéance",
  "portail.fournir": "Fournir",
  "portail.pieceTransmise": "Pièce transmise au cabinet.",
  "portail.formalitesSousTitre": "Formalités et services demandés au cabinet",
  "portail.nouvelle": "Nouvelle",
  "portail.messages": "message(s)",
  "portail.demandePrefixe": "Demande",
  "portail.demandeSuffixe": "envoyée au cabinet.",
  "portail.annuler": "Annuler",
  "portail.envoyer": "Envoyer",
  "portail.creee": "Créée",
  "portail.details": "Détails",
  "portail.piecesJointes": "Pièces jointes",
  "portail.historique": "Historique",
  "portail.discussion": "Discussion",
  "portail.aucunMessage": "Aucun message",
  "portail.ecrireMessage": "Écrire un message au cabinet",
  "portail.ecrireMessagePlaceholder": "Écrire un message…",
  "portail.envoyerMessage": "Envoyer le message",
  "portail.joindrePiece": "Joindre une pièce",
  "portail.mesEtats": "Mes états financiers",
  "portail.produits": "Produits",
  "portail.charges": "Charges",
  "portail.resultat": "Résultat",
  "portail.tresorerie": "Trésorerie",
  "portail.synthese": "Synthèse",
  "portail.factures": "Factures",
  "portail.mesFactures": "Mes factures",
  "portail.mesFacturesSousTitre": "Honoraires émis par votre cabinet — une facture en brouillon reste interne au cabinet",
  "portail.aucuneFactureEmise": "Aucune facture émise",
  "portail.payee": "Payée",
  "portail.enRetard": "En retard",
  "portail.brouillon": "Brouillon",
  "portail.emiseLe": "Émise le",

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

  // P196 — the client portal, label by label.
  "portail.bienvenue": "Welcome",
  "portail.sousTitre": "FIMAAC client portal",
  "portail.mesDemandes": "My requests",
  "portail.enCours": "In progress",
  "portail.piecesAFournir": "Documents to provide",
  "portail.echeances": "Deadlines",
  "portail.bandeauTitre": "Need a filing or a document?",
  "portail.bandeauTexte": "Upload your documents or create a request from the Requests tab.",
  "portail.mesDocuments": "My documents",
  "portail.deposezPieces": "Upload your supporting documents",
  "portail.televerser": "Upload",
  "portail.glissez": "Click or drag your files",
  "portail.centreDemandes": "Request centre",
  "portail.centreSousTitre": "firm requests, my requests & filings",
  "portail.demandesCabinet": "Firm requests",
  "portail.nouvelleDemande": "New request",
  "portail.demandesCabinetSousTitre": "Documents requested by your firm — upload them here",
  "portail.periode": "Period",
  "portail.echeance": "due",
  "portail.fournir": "Provide",
  "portail.pieceTransmise": "Document sent to your firm.",
  "portail.formalitesSousTitre": "Filings and services requested from your firm",
  "portail.nouvelle": "New",
  "portail.messages": "message(s)",
  "portail.demandePrefixe": "Request",
  "portail.demandeSuffixe": "sent to your firm.",
  "portail.annuler": "Cancel",
  "portail.envoyer": "Send",
  "portail.creee": "Created",
  "portail.details": "Details",
  "portail.piecesJointes": "Attachments",
  "portail.historique": "History",
  "portail.discussion": "Discussion",
  "portail.aucunMessage": "No message",
  "portail.ecrireMessage": "Write a message to your firm",
  "portail.ecrireMessagePlaceholder": "Write a message…",
  "portail.envoyerMessage": "Send the message",
  "portail.joindrePiece": "Attach a document",
  "portail.mesEtats": "My financial statements",
  "portail.produits": "Revenue",
  "portail.charges": "Expenses",
  "portail.resultat": "Result",
  "portail.tresorerie": "Cash",
  "portail.synthese": "Summary",
  "portail.factures": "Invoices",
  "portail.mesFactures": "My invoices",
  "portail.mesFacturesSousTitre": "Fees issued by your firm — a draft invoice stays inside the firm",
  "portail.aucuneFactureEmise": "No invoice issued",
  "portail.payee": "Paid",
  "portail.enRetard": "Overdue",
  "portail.brouillon": "Draft",
  "portail.emiseLe": "Issued on",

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
