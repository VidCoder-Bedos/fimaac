// ============================================================================
// FIMAAC — Ce que le journal d'audit écrit à l'écran
//
// Le journal enregistre des codes machine (`LETTER`, `VALIDATE_ENTRY`,
// `JournalEntryLine`). C'est le bon format pour une base : il ne bouge pas quand
// la langue de l'interface change. Mais l'écran les affichait **tels quels** :
// un comptable lisait « LETTER » sur « JournalEntryLine ».
//
// Ici on traduit, sans jamais inventer : un code inconnu s'affiche tel qu'il est
// enregistré. Une trace d'audit qui afficherait « Action inconnue » cacherait au
// lecteur le seul mot que la base sait dire.
// ============================================================================

/** Libellés des actions d'audit, dans les mots de l'écran. */
const ACTIONS: Record<string, string> = {
  ADJUST_STOCK: "Ajustement de stock",
  CREATE_FIXED_ASSET: "Création d'une immobilisation",
  CREATE_JOURNAL: "Création d'un journal",
  CREATE_MISSION: "Création d'une mission",
  CREATE_RECON_RULE: "Création d'une règle de rapprochement",
  CREATE_STOCK_ITEM: "Création d'un article en stock",
  CREATE_TASK: "Création d'une tâche",
  DELETE_RECON_RULE: "Suppression d'une règle de rapprochement",
  DELETE_STOCK_ITEM: "Suppression d'un article en stock",
  DELETE_TEMPLATE: "Suppression d'un modèle d'écriture",
  DOC_POST: "Comptabilisation d'une pièce",
  DOC_RECLASSIFY: "Reclassement d'une pièce",
  TAX_DEADLINE_STATUS: "Statut d'une échéance fiscale",
  ACTIVATE_TEMPLATE: "Activation d'un modèle d'écriture",
  ADD_HOLIDAY: "Ajout d'un jour férié",
  AFFECT_TASK_MISSION: "Rattachement d'une tâche à une mission",
  AFFECT_TIER: "Affectation d'un tiers",
  AFFECT_TIER_MASSE: "Affectation de tiers en masse",
  ANNOUNCEMENT: "Annonce publiée",
  AUTOLIQ: "Liquidation automatique d'une taxe",
  AUTO_RECONCILE: "Rapprochement bancaire automatique",
  BANK_TX: "Mouvement bancaire",
  CABINET_LOGO: "Logo du cabinet",
  CABINET_REACTIVATE: "Réactivation d'un cabinet",
  CABINET_SUSPEND: "Suspension d'un cabinet",
  CHANGE_EMAIL: "Changement d'adresse e-mail",
  CHANGE_PASSWORD: "Changement de mot de passe",
  CLIENT_REQUEST: "Demande d'un client",
  CLIENT_REQ_STATUS: "Statut d'une demande client",
  CLOSE_FISCAL_YEAR: "Clôture d'exercice",
  CLOSE_PERIOD: "Clôture de période",
  COMPANY_PAYS: "Pays de l'entreprise",
  COMPANY_TAX_PROFILE_UPDATE: "Profil fiscal de l'entreprise",
  COMPANY_TVA_PERIODICITE: "Périodicité de TVA",
  CORRIGE_TIER: "Correction d'un tiers",
  COUNTER_ENTRY: "Contre-passation d'écriture",
  CREATE_ACCESS: "Création d'un accès",
  CREATE_COMPANY_WITH_ACCESS: "Création d'une entreprise et de son accès",
  CREATE_ENTRY: "Création d'écriture",
  CREATE_PERIOD: "Création de période",
  CREATE_TEMPLATE: "Création d'un modèle d'écriture",
  CREATE_TIER: "Création d'un tiers",
  DELETE_THIRD_PARTY: "Suppression d'un tiers",
  DETACHE_TIER: "Détachement d'un tiers",
  DOC_CATEGORY: "Catégorie de pièce",
  DOC_REQUEST: "Demande de pièce",
  DOC_REQUEST_STATUS: "Statut d'une demande de pièce",
  DOC_RESPONDED: "Pièce fournie en réponse",
  DOC_STATUS: "Statut d'une pièce",
  ENTRY_STATUS: "Statut d'une écriture",
  FISCAL_CHECK_DECISION: "Décision sur un contrôle fiscal",
  FISCAL_CHECK_DECISION_RESET: "Annulation d'une décision de contrôle",
  FISCAL_YEAR_OPEN: "Ouverture d'exercice",
  FS_SESSION: "Session d'états financiers",
  GEN_IS: "Génération de la déclaration d'IS",
  GEN_TVA: "Génération de la déclaration de TVA",
  IMPORT_ENTRIES: "Import d'écritures",
  LETTER: "Lettrage",
  MISSION_PROGRESS: "Progression d'une mission",
  TASK_STATUS: "Statut d'une tâche",
  LINK_DOC: "Rattachement d'une pièce",
  OCR_DOC: "Lecture d'une pièce par OCR",
  OCR_FIELD_MANUAL: "Correction manuelle d'un champ lu",
  PAY_INVOICE: "Paiement d'une facture",
  PLAN_CHANGE: "Changement de formule",
  PLATFORM_LOGO: "Logo de la plateforme",
  PLATFORM_SEED: "Initialisation de la plateforme",
  POINT_ALL: "Pointage bancaire par lot",
  POLITIQUE_TIERS: "Politique de tiers",
  POLITIQUE_TIERS_CABINET: "Politique de tiers du cabinet",
  RECONCILE: "Rapprochement bancaire",
  REGENERATE_ACCESS: "Régénération d'un accès",
  REMOVE_HOLIDAY: "Retrait d'un jour férié",
  REOPEN_FISCAL_YEAR: "Réouverture d'exercice",
  REOPEN_PERIOD: "Réouverture de période",
  REPARE_TIERS_GROUPE: "Réparation des tiers d'un groupe",
  REPARE_TIERS_MASSE: "Réparation de tiers en masse",
  RESEAL_LIASSE: "Nouveau scellement de la liasse",
  RUN_PAYROLL: "Calcul de paie",
  SAISIE_NOTE: "Saisie d'une note",
  SEAL_LIASSE: "Scellement de la liasse",
  SUPPR_NOTE: "Suppression d'une note",
  TAX_ADJUSTMENT_CREATE: "Création d'un ajustement fiscal",
  TAX_ADJUSTMENT_DELETE: "Suppression d'un ajustement fiscal",
  TAX_PAID: "Paiement d'une taxe",
  TAX_PAYMENT_REQ: "Demande de paiement de taxe",
  TAX_RULE_EDIT: "Modification d'une règle fiscale",
  TIER_PAYS: "Pays d'un tiers",
  UNLETTER: "Délettrage",
  UNLINK_DOC: "Détachement d'une pièce",
  UPDATE_ACCESS_EMAIL: "Mise à jour de l'adresse d'un accès",
  UPDATE_ENTRY: "Modification d'écriture",
  UPLOAD_DOC: "Dépôt d'une pièce",
  VALIDATE_ENTRY: "Validation d'écriture",
};

/** Libellés des entités touchées : « Ligne d'écriture », pas `JournalEntryLine`. */
const ENTITES: Record<string, string> = {
  Access: "Accès",
  Account: "Compte comptable",
  AccountingPeriod: "Période comptable",
  Announcement: "Annonce",
  BankTransaction: "Transaction bancaire",
  Cabinet: "Cabinet",
  ClientRequest: "Demande client",
  Company: "Entreprise",
  Document: "Pièce",
  DocumentRequest: "Demande de pièce",
  EntryTemplate: "Modèle d'écriture",
  FSSession: "Session d'états financiers",
  FiscalCheck: "Contrôle fiscal",
  FixedAsset: "Immobilisation",
  Journal: "Journal comptable",
  ReconRule: "Règle de rapprochement",
  StockItem: "Article en stock",
  TaxDeadline: "Échéance fiscale",
  FiscalYear: "Exercice",
  Holiday: "Jour férié",
  Invoice: "Facture",
  JournalEntry: "Écriture",
  JournalEntryLine: "Ligne d'écriture",
  LiasseSeal: "Scellement de liasse",
  ManualNote: "Note",
  // Le code est déjà le mot français : le libellé ne peut pas en différer.
  Mission: "Mission",
  Task: "Tâche",
  Organization: "Organisation",
  Payslip: "Bulletin de paie",
  PlatformAnnouncement: "Annonce de la plateforme",
  Subscription: "Abonnement",
  System: "Système",
  TaxAdjustment: "Ajustement fiscal",
  TaxPaymentRequest: "Demande de paiement de taxe",
  TaxRule: "Règle fiscale",
  ThirdParty: "Tiers",
  User: "Utilisateur",
};

/**
 * L'action d'une trace, en clair.
 *
 * Inconnue → le code tel qu'il est enregistré : la base reste lisible, et une
 * action ajoutée sans libellé se voit à l'écran au lieu de se cacher.
 */
export function libelleActionAudit(action: string): string {
  return ACTIONS[action] ?? action;
}

/** L'entité touchée par une trace, en clair (même règle de repli). */
export function libelleEntiteAudit(entity: string): string {
  return ENTITES[entity] ?? entity;
}
