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

  "parametres.titre": "Paramètres",
  "parametres.sousTitre": "Compte, organisation & données",
  "parametres.ongletProfil": "Profil",
  "parametres.ongletSecurite": "Sécurité",
  "parametres.ongletOrganisation": "Organisation",
  "parametres.ongletDonnees": "Données",
  "parametres.profilTitre": "Profil utilisateur",
  "parametres.typeCompte": "Type de compte",
  "parametres.derniereConnexion": "Dernière connexion",
  "parametres.deuxFA": "2FA",
  "parametres.activee": "Activée",
  "parametres.desactivee": "Désactivée",
  "parametres.statut": "Statut",
  "parametres.actif": "Actif",
  "parametres.inactif": "Inactif",
  "parametres.cabinetComptable": "Cabinet comptable",
  "parametres.plateforme": "Plateforme",
  "parametres.nom": "Nom",
  "parametres.formeJuridique": "Forme juridique",
  "parametres.nif": "NIF",
  "parametres.email": "E-mail",
  "parametres.ville": "Ville",
  "parametres.pays": "Pays",
  "parametres.planActuel": "Plan actuel",
  "parametres.creeLe": "Créé le",
  "parametres.politiqueTitre": "Politique de tiers du cabinet",
  "parametres.politiqueSousTitre": "Appliquée aux dossiers qui n'ont pas leur propre réglage",
  "parametres.exigee": "Exigée",
  "parametres.nonExigee": "Non exigée",
  "parametres.politiqueExigeToast": "Le cabinet exige désormais un tiers avant validation.",
  "parametres.politiqueLeveToast": "Le cabinet n'exige plus de tiers avant validation.",
  "parametres.politiqueCase": "Exiger un tiers sur les lignes 40x/41x avant validation",
  "parametres.politiqueCompte": "dossier(s) héritent de ce réglage,",
  "parametres.politiqueRegle": "l'ont réglé pour eux-mêmes (Comptabilité › Tiers).",
  "parametres.politiqueRefus": "Activer est refusé si un dossier héritier porte déjà des pièces validées sans auxiliaire — la règle ne vaut jamais pour les seules pièces futures.",
  "parametres.sauvegardeTitre": "Sauvegarde des données",
  "parametres.sauvegardeSousTitre": "Vos données sont stockées localement dans votre navigateur.",
  "parametres.exporter": "Exporter (JSON)",
  "parametres.importer": "Importer",
  "parametres.reinitialiser": "Réinitialiser",
  "parametres.collezJson": "Collez le JSON exporté :",
  "parametres.importReussi": "Import réussi.",
  "parametres.resetTitre": "Réinitialiser les données de démonstration ?",
  "parametres.resetTexte": "Toutes les écritures, déclarations et pièces du dossier de démonstration seront remplacées par le jeu de données d'origine. Ce qui a été saisi depuis l'installation sera",
  "parametres.resetPerdu": "définitivement perdu",
  "parametres.resetAstuce": "Astuce : exportez d'abord une sauvegarde JSON — elle pourra être réimportée.",
  "parametres.annuler": "Annuler",
  "parametres.effacerRestaurer": "Effacer et restaurer",
  "parametres.donneesRestaurees": "Données de démonstration restaurées.",
  "parametres.avertissement": "Application de démonstration V0.1. L'authentification et le stockage sont côté navigateur. En production, FIMAAC utilise NestJS + PostgreSQL avec hachage serveur et isolation multi-tenant.",
  "parametres.mdpDifferent": "La confirmation ne correspond pas au nouveau mot de passe.",
  "parametres.mdpModifie": "Mot de passe modifié avec succès.",
  "parametres.erreur": "Erreur",
  "parametres.emailMisAJour": "E-mail de connexion mis à jour :",
  "parametres.identifiantsGeneres": "Vos identifiants ont été générés par votre cabinet :",
  "parametres.changezMdp": "changez ce mot de passe temporaire",
  "parametres.ciDessous": "ci-dessous.",
  "parametres.changerMdp": "Changer mon mot de passe",
  "parametres.changerMdpSous": "Minimum 8 caractères. Doit être différent de l'ancien.",
  "parametres.ancienMdp": "Ancien mot de passe",
  "parametres.nouveauMdp": "Nouveau mot de passe",
  "parametres.confirmerMdp": "Confirmer le nouveau mot de passe",
  "parametres.modifierMdp": "Modifier le mot de passe",
  "parametres.changerEmail": "Changer mon e-mail de connexion",
  "parametres.changerEmailSous": "Confirmation par votre mot de passe actuel.",
  "parametres.emailActuel": "E-mail actuel",
  "parametres.nouvelEmail": "Nouvel e-mail",
  "parametres.mdpActuel": "Mot de passe actuel",
  "parametres.mdpActuelHint": "Pour confirmer votre identité.",
  "parametres.modifierEmail": "Modifier l'e-mail",
  "facturation.titre": "Facturation & abonnement",
  "facturation.paiementEn": "Système de paiement en",
  "facturation.bandeauReste": "(adapter). Aucune plateforme de paiement réelle n'est connectée. En production : intégration Mobile Money / carte (adapter documenté).",
  "facturation.modeSimulation": "mode simulation",
  "facturation.abonnementActuel": "Abonnement actuel",
  "facturation.essai": "Période d'essai",
  "facturation.sieges": "sièges",
  "facturation.parMois": "/mois",
  "facturation.plansDisponibles": "Plans disponibles",
  "facturation.choisir": "Choisir",
  "facturation.factures": "Factures",
  "facturation.aucuneFacture": "Aucune facture.",
  "facturation.payee": "Payée",
  "facturation.payerSim": "Payer (sim.)",
  "facturation.planEssai": "Essai",
  "facturation.planStarter": "Starter",
  "facturation.planPro": "Pro",
  "facturation.planEnterprise": "Enterprise",
  "facturation.f1Cabinet": "1 cabinet",
  "facturation.f3Utilisateurs": "3 utilisateurs",
  "facturation.fTousModules": "Tous les modules",
  "facturation.f50Clients": "50 clients",
  "facturation.f5Utilisateurs": "5 utilisateurs",
  "facturation.fComptaFiscalite": "Compta + Fiscalité",
  "facturation.fClientsIllimites": "Clients illimités",
  "facturation.f15Utilisateurs": "15 utilisateurs",
  "facturation.fEtatsIaConformite": "États + IA + Conformité",
  "facturation.fIllimite": "Illimité",
  "facturation.fMultiPays": "Multi-pays OHADA",
  "facturation.fApiSupport": "API & support",

  "missions.titre": "Missions & tâches",
  "missions.sousTitre": "Workflow du cabinet",
  "missions.boutonTache": "Tâche",
  "missions.boutonMission": "Mission",
  "missions.statMissions": "Missions",
  "missions.statEnCours": "En cours",
  "missions.statOuvertes": "Tâches ouvertes",
  "missions.statTerminees": "Tâches terminées",
  "missions.listeMissions": "Missions",
  "missions.listeTaches": "Tâches",
  "missions.aligner": "Aligner sur les tâches",
  "missions.sansTache": "une tâche se rattache depuis la liste des tâches.",
  "missions.voir": "Voir",
  "missions.masquer": "Masquer",
  "missions.lesTaches": "les tâches de cette mission",
  "missions.marquer": "Marquer",
  "missions.comme": "comme",
  "missions.echeance": "échéance",
  "missions.enRetard": "En retard",
  "missions.aucuneMission": "— Aucune mission —",
  "missions.missionDeLaTache": "Mission de la tâche",
  "missions.nouvelleMission": "Nouvelle mission",
  "missions.nouvelleTache": "Nouvelle tâche",
  "missions.champTitre": "Titre",
  "missions.champClient": "Client",
  "missions.champType": "Type",
  "missions.champEcheance": "Échéance",
  "missions.champPriorite": "Priorité",
  "missions.champClientOptionnel": "Client (optionnel)",
  "missions.champMissionOptionnel": "Mission (optionnel)",
  "missions.cabinet": "— Cabinet (aucun dossier) —",
  "missions.annuler": "Annuler",
  "missions.creer": "Créer",
  "missions.prioriteBasse": "Basse",
  "missions.prioriteMoyenne": "Moyenne",
  "missions.prioriteHaute": "Haute",
  "missions.dossierSansMission": "Ce dossier n'a pas encore de mission.",
  "missions.choisirClient": "Choisissez d'abord un client : une mission appartient toujours à un dossier.",
  "missions.typeRevision": "révision",
  "missions.typeCloture": "clôture",
  "missions.typeFiscal": "fiscal",
  "missions.typeSocial": "social",
  "missions.typeConseil": "conseil",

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

  "parametres.titre": "Settings",
  "parametres.sousTitre": "Account, organisation & data",
  "parametres.ongletProfil": "Profile",
  "parametres.ongletSecurite": "Security",
  "parametres.ongletOrganisation": "Organisation",
  "parametres.ongletDonnees": "Data",
  "parametres.profilTitre": "User profile",
  "parametres.typeCompte": "Account type",
  "parametres.derniereConnexion": "Last sign-in",
  "parametres.deuxFA": "2FA",
  "parametres.activee": "Enabled",
  "parametres.desactivee": "Disabled",
  "parametres.statut": "Status",
  "parametres.actif": "Active",
  "parametres.inactif": "Inactive",
  "parametres.cabinetComptable": "Accounting firm",
  "parametres.plateforme": "Platform",
  "parametres.nom": "Name",
  "parametres.formeJuridique": "Legal form",
  "parametres.nif": "TIN",
  "parametres.email": "Email",
  "parametres.ville": "City",
  "parametres.pays": "Country",
  "parametres.planActuel": "Current plan",
  "parametres.creeLe": "Created on",
  "parametres.politiqueTitre": "Firm third-party policy",
  "parametres.politiqueSousTitre": "Applied to files with no setting of their own",
  "parametres.exigee": "Required",
  "parametres.nonExigee": "Not required",
  "parametres.politiqueExigeToast": "The firm now requires a third party before validation.",
  "parametres.politiqueLeveToast": "The firm no longer requires a third party before validation.",
  "parametres.politiqueCase": "Require a third party on 40x/41x lines before validation",
  "parametres.politiqueCompte": "file(s) inherit this setting,",
  "parametres.politiqueRegle": "set it for themselves (Bookkeeping › Third parties).",
  "parametres.politiqueRefus": "Enabling is refused if an inheriting file already holds validated entries without a third party — the rule never applies to future entries alone.",
  "parametres.sauvegardeTitre": "Data backup",
  "parametres.sauvegardeSousTitre": "Your data is stored locally in your browser.",
  "parametres.exporter": "Export (JSON)",
  "parametres.importer": "Import",
  "parametres.reinitialiser": "Reset",
  "parametres.collezJson": "Paste the exported JSON:",
  "parametres.importReussi": "Import complete.",
  "parametres.resetTitre": "Reset the demonstration data?",
  "parametres.resetTexte": "Every entry, statement and document of the demonstration file will be replaced by the original data set. Anything typed since installation will be",
  "parametres.resetPerdu": "permanently lost",
  "parametres.resetAstuce": "Tip: export a JSON backup first — it can be imported again.",
  "parametres.annuler": "Cancel",
  "parametres.effacerRestaurer": "Erase and restore",
  "parametres.donneesRestaurees": "Demonstration data restored.",
  "parametres.avertissement": "Demonstration application V0.1. Authentication and storage run in the browser. In production, FIMAAC uses NestJS + PostgreSQL with server-side hashing and multi-tenant isolation.",
  "parametres.mdpDifferent": "The confirmation does not match the new password.",
  "parametres.mdpModifie": "Password changed successfully.",
  "parametres.erreur": "Error",
  "parametres.emailMisAJour": "Sign-in email updated:",
  "parametres.identifiantsGeneres": "Your credentials were generated by your firm:",
  "parametres.changezMdp": "change this temporary password",
  "parametres.ciDessous": "below.",
  "parametres.changerMdp": "Change my password",
  "parametres.changerMdpSous": "At least 8 characters. Must differ from the old one.",
  "parametres.ancienMdp": "Old password",
  "parametres.nouveauMdp": "New password",
  "parametres.confirmerMdp": "Confirm the new password",
  "parametres.modifierMdp": "Change password",
  "parametres.changerEmail": "Change my sign-in email",
  "parametres.changerEmailSous": "Confirmed with your current password.",
  "parametres.emailActuel": "Current email",
  "parametres.nouvelEmail": "New email",
  "parametres.mdpActuel": "Current password",
  "parametres.mdpActuelHint": "To confirm your identity.",
  "parametres.modifierEmail": "Change email",
  "facturation.titre": "Billing & subscription",
  "facturation.paiementEn": "Payment system in",
  "facturation.bandeauReste": "(adapter). No real payment platform is connected. In production: Mobile Money / card integration (documented adapter).",
  "facturation.modeSimulation": "simulation mode",
  "facturation.abonnementActuel": "Current subscription",
  "facturation.essai": "Trial period",
  "facturation.sieges": "seats",
  "facturation.parMois": "/month",
  "facturation.plansDisponibles": "Available plans",
  "facturation.choisir": "Choose",
  "facturation.factures": "Invoices",
  "facturation.aucuneFacture": "No invoice.",
  "facturation.payee": "Paid",
  "facturation.payerSim": "Pay (sim.)",
  "facturation.planEssai": "Trial",
  "facturation.planStarter": "Starter",
  "facturation.planPro": "Pro",
  "facturation.planEnterprise": "Enterprise",
  "facturation.f1Cabinet": "1 firm",
  "facturation.f3Utilisateurs": "3 users",
  "facturation.fTousModules": "All modules",
  "facturation.f50Clients": "50 clients",
  "facturation.f5Utilisateurs": "5 users",
  "facturation.fComptaFiscalite": "Bookkeeping + Tax",
  "facturation.fClientsIllimites": "Unlimited clients",
  "facturation.f15Utilisateurs": "15 users",
  "facturation.fEtatsIaConformite": "Statements + AI + Compliance",
  "facturation.fIllimite": "Unlimited",
  "facturation.fMultiPays": "Multi-country OHADA",
  "facturation.fApiSupport": "API & support",

  "missions.titre": "Missions & tasks",
  "missions.sousTitre": "Firm workflow",
  "missions.boutonTache": "Task",
  "missions.boutonMission": "Mission",
  "missions.statMissions": "Missions",
  "missions.statEnCours": "In progress",
  "missions.statOuvertes": "Open tasks",
  "missions.statTerminees": "Completed tasks",
  "missions.listeMissions": "Missions",
  "missions.listeTaches": "Tasks",
  "missions.aligner": "Align with the tasks",
  "missions.sansTache": "a task is linked from the task list.",
  "missions.voir": "Show",
  "missions.masquer": "Hide",
  "missions.lesTaches": "this mission's tasks",
  "missions.marquer": "Mark",
  "missions.comme": "as",
  "missions.echeance": "due",
  "missions.enRetard": "Overdue",
  "missions.aucuneMission": "— No mission —",
  "missions.missionDeLaTache": "Task's mission",
  "missions.nouvelleMission": "New mission",
  "missions.nouvelleTache": "New task",
  "missions.champTitre": "Title",
  "missions.champClient": "Client",
  "missions.champType": "Type",
  "missions.champEcheance": "Due date",
  "missions.champPriorite": "Priority",
  "missions.champClientOptionnel": "Client (optional)",
  "missions.champMissionOptionnel": "Mission (optional)",
  "missions.cabinet": "— Firm (no file) —",
  "missions.annuler": "Cancel",
  "missions.creer": "Create",
  "missions.prioriteBasse": "Low",
  "missions.prioriteMoyenne": "Medium",
  "missions.prioriteHaute": "High",
  "missions.dossierSansMission": "This file has no mission yet.",
  "missions.choisirClient": "Choose a client first: a mission always belongs to a file.",
  "missions.typeRevision": "audit",
  "missions.typeCloture": "year-end close",
  "missions.typeFiscal": "tax",
  "missions.typeSocial": "payroll",
  "missions.typeConseil": "advisory",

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

/**
 * P201 — la langue du dossier, pour qui ne peut pas lire l'état.
 *
 * Un module de calcul (`periods`, `thirdParties`…) doit prononcer ses refus dans
 * la langue du dossier, mais il ne connaît pas `store` : l'importer depuis la
 * table des refus créait un cycle (`store → periods → refusAction → store`) qui
 * faisait tomber `NOW` à l'initialisation.
 *
 * `store` **branche** donc la lecture ici, une fois, au chargement. Sans
 * branchement (catalogue seul, test d'un module pur), on répond la langue par
 * défaut : un refus se dit toujours, il ne lève jamais.
 */
let lireLangueDossier: (() => Langue) | null = null;

/** Branche la lecture de la langue du dossier (appelée une fois par `store`). */
export function brancherLangueDossier(lire: () => Langue): void {
  lireLangueDossier = lire;
}

/** La langue du dossier, ou la langue par défaut si l'état n'est pas branché. */
export function langueDuDossier(): Langue {
  try {
    return langueDepuis(lireLangueDossier?.());
  } catch {
    return LANGUE_DEFAUT;
  }
}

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

/**
 * P196/P197 — le raccourci d'écran : `tr("portail.televerser")`.
 *
 * Deux écrans l'ont copié avant qu'il existe ici ; il vit désormais à côté de
 * `t()`, pour que la clé reste typée (`Cle`) et qu'aucun écran n'invente sa
 * propre façon de lire le catalogue.
 */
export function texteur(langue: Langue): (cle: Cle) => string {
  return (cle) => t(cle, langue);
}
