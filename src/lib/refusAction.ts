// ============================================================================
// FIMAAC — P200 : un refus se dit dans la langue du dossier
//
// `actions.ts` refusait en français, dans le corps de la fonction, à 142
// endroits : un cabinet anglophone lisait « Exercice hors bornes (1990-2100). »
// au milieu d'un écran anglais, et traduire l'écran n'y changeait rien — le mot
// naissait dans l'action, pas dans la page.
//
// Ici, les **codes** du refus et leurs deux formulations. Le message porte ses
// valeurs par des `{places}` : `messageRefus("COMPTE_PAS_TIERS", { compte: "411" })`.
//
// Différence assumée avec la trace d'audit (P195) : un **refus** est prononcé,
// pas enregistré. Il se dit donc dans la langue du dossier **au moment où il est
// prononcé** ; la trace, elle, garde le mot de son geste.
//
// Un code inconnu rend son code : un refus muet vaudrait moins qu'un refus
// technique. Aucune fonction de ce module n'écrit en base.
// ============================================================================

import { langueDuDossier, type Langue } from "./i18n";

const REFUS = {
  ACCES_PORTAIL_EXISTANT: { fr: "Cette entreprise a déjà un accès portail.", en: "This company already has portal access." },
  ADRESSE_DEJA_PRISE: { fr: "Un compte utilise déjà cette adresse e-mail.", en: "An account already uses this email address." },
  ADRESSE_DEJA_PRISE_AUTRE: { fr: "Un autre compte utilise déjà cette adresse e-mail.", en: "Another account already uses this email address." },
  ADRESSE_INVALIDE: { fr: "Adresse e-mail invalide.", en: "Invalid email address." },
  ADRESSE_INVALIDE_IDENTIFIANT: { fr: "Adresse e-mail invalide — elle devient l'identifiant de connexion de l'entreprise.", en: "Invalid email address — it becomes the company's sign-in identifier." },
  ANCIEN_MDP_INCORRECT: { fr: "L'ancien mot de passe est incorrect.", en: "The old password is incorrect." },
  AUCUNE_ECRITURE_EXERCICE: { fr: "Aucune écriture sur l'exercice {exercice}{detail} : la déclaration IS ne peut pas être établie. Aucun montant n'est inventé.", en: "No entry in financial year {exercice}{detail}: the corporate tax return cannot be established. No amount is invented." },
  AUCUNE_LIGNE: { fr: "Aucune ligne à enregistrer.", en: "No line to save." },
  AUCUNE_LIGNE_AUTOLIQ: { fr: "Aucune ligne d'achat ne porte de code d'autoliquidation (AUTOLIQ).", en: "No purchase line carries a self-liquidation code (AUTOLIQ)." },
  AUCUNE_LIGNE_INCOHERENTE_COMPTE: { fr: "Aucune ligne incohérente sur le compte {compte} : rien à réparer.", en: "No inconsistent line on account {compte}: nothing to repair." },
  AUCUNE_LIGNE_INCOHERENTE_TIERS: { fr: "Aucune ligne incohérente sur le compte {compte} portant ce tiers : rien à réparer.", en: "No inconsistent line on account {compte} carrying this third party: nothing to repair." },
  AUCUNE_PIECE_PLACEE: { fr: "Aucune pièce n'a pu être placée dans un exercice ouvert.", en: "No entry could be placed in an open financial year." },
  AUCUN_ACCES_PORTAIL: { fr: "Aucun accès portail n'existe pour cette entreprise.", en: "No portal access exists for this company." },
  AUCUN_EMPLOYE: { fr: "Aucun employé pour cette entreprise.", en: "No employee for this company." },
  AUCUN_TIERS_FAUTIF: { fr: "Aucun tiers fautif indiqué : rien à réparer.", en: "No faulty third party given: nothing to repair." },
  AUTOLIQ_DEJA_COMPTABILISEE: { fr: "Autoliquidation déjà comptabilisée sur cette écriture.", en: "Self-liquidation is already posted on this entry." },
  BULLETINS_SANS_JOURNAL: { fr: "Bulletins générés — aucun journal « Paie » : créez-en un pour générer l'écriture comptable.", en: "Payslips generated — no “Payroll” journal: create one to generate the accounting entry." },
  CABINET_INTROUVABLE: { fr: "Cabinet introuvable.", en: "Firm not found." },
  CLOTURE_BROUILLONS: { fr: "{periode} : {n} écriture(s) non validée(s) — {numeros}{suite}. Validez-les ou rejetez-les explicitement avant de clôturer.", en: "{periode}: {n} unvalidated entry(ies) — {numeros}{suite}. Validate them, or reject them explicitly, before closing." },
  COMPTE_HORS_PLAN: { fr: "Compte {compte} introuvable dans le plan.", en: "Account {compte} not found in the chart." },
  COMPTE_NON_IMPUTABLE: { fr: "Le compte {code} ({libelle}) n'est pas imputable.", en: "Account {code} ({libelle}) cannot be posted to." },
  COMPTE_PAS_TIERS: { fr: "Le compte {compte} n'est pas un compte de tiers.", en: "Account {compte} is not a third-party account." },
  COMPTE_PAS_TIERS_DETACHER: { fr: "Le compte {compte} n'est pas un compte de tiers : détachez le tiers au lieu de le remplacer.", en: "Account {compte} is not a third-party account: detach the third party instead of replacing it." },
  DATE_FORMAT: { fr: "Date attendue au format AAAA-MM-JJ.", en: "Date expected as YYYY-MM-DD." },
  DELETTRAGE_MOTIF: { fr: "Délettrage refusé : il doit dire son motif (au moins 3 caractères).", en: "Unlettering refused: it must state its reason (at least 3 characters)." },
  DELETTRAGE_RIEN_A_FAIRE: { fr: "Délettrage refusé : aucune de ces lignes n'est lettrée, il n'y a rien à délettrer.", en: "Unlettering refused: none of these lines is lettered, there is nothing to unletter." },
  DOSSIER_INTROUVABLE: { fr: "Dossier introuvable.", en: "File not found." },
  DOSSIER_MANQUANT: { fr: "Dossier manquant.", en: "Missing file." },
  ECRITURE_ANNULEE_AUTOLIQ: { fr: "Une écriture annulée ne s'autoliquide pas.", en: "A cancelled entry cannot self-liquidate." },
  ECRITURE_DESEQUILIBREE: { fr: "Écriture déséquilibrée : écart de {ecart} FCFA.", en: "Unbalanced entry: difference of {ecart} FCFA." },
  ECRITURE_INTROUVABLE: { fr: "Écriture introuvable.", en: "Entry not found." },
  ENTREPRISE_INTROUVABLE: { fr: "Entreprise introuvable.", en: "Company not found." },
  EXERCICE_DEJA_CLOS: { fr: "L'exercice {exercice} est déjà clos.", en: "Financial year {exercice} is already closed." },
  EXERCICE_FORMAT: { fr: "Exercice attendu au format AAAA.", en: "Financial year expected as YYYY." },
  EXERCICE_HORS_BORNES: { fr: "Exercice hors bornes (1990-2100).", en: "Financial year out of range (1990-2100)." },
  EXERCICE_INTROUVABLE: { fr: "Exercice introuvable.", en: "Financial year not found." },
  EXERCICE_MANQUANT_SCELLEMENT: { fr: "Exercice manquant : un scellement se rattache à un exercice.", en: "Missing financial year: a seal is always attached to one." },
  EXERCICE_NON_CLOS: { fr: "L'exercice {exercice} n'est pas clos.", en: "Financial year {exercice} is not closed." },
  FICHIER_ILLISIBLE: { fr: "Fichier illisible.", en: "Unreadable file." },
  IS_NON_CALCULABLE: { fr: "IS non calculable sur ce dossier.", en: "Corporate tax cannot be computed on this file." },
  JOURNAL_MANQUANT: { fr: "Journal manquant.", en: "Missing journal." },
  JOUR_FERIE_DEJA_DECLARE: { fr: "Ce jour férié est déjà déclaré.", en: "This public holiday is already declared." },
  JOUR_FERIE_LIBELLE: { fr: "Indiquez le libellé du jour férié.", en: "Give the public holiday a name." },
  LIASSE_MODIFIEE: { fr: "La liasse a changé depuis le scellement du {date} : {ecarts}{suite}. Un re-scellement exige un motif (5 caractères minimum).", en: "The package has changed since it was sealed on {date}: {ecarts}{suite}. Resealing requires a reason (5 characters minimum)." },
  LIGNE_ECRITURE_INTROUVABLE: { fr: "Ligne d'écriture introuvable.", en: "Entry line not found." },
  LIGNE_SANS_TIERS: { fr: "Cette ligne ne porte aucun tiers.", en: "This line carries no third party." },
  MDP_INCORRECT: { fr: "Mot de passe incorrect.", en: "Incorrect password." },
  MISSION_INCONNUE: { fr: "Mission inconnue : {id}.", en: "Unknown mission: {id}." },
  MODELE_INTROUVABLE: { fr: "Modèle introuvable.", en: "Template not found." },
  MODELE_NON_LIE: { fr: "Modèle non lié à une entreprise ou un journal.", en: "Template not linked to a company or a journal." },
  MOIS_DEBUT_BORNES: { fr: "Mois de début attendu entre 1 et 12.", en: "Start month expected between 1 and 12." },
  MONTANT_NUL: { fr: "Montant nul — renseignez au moins deux lignes.", en: "Zero amount — fill in at least two lines." },
  MONTANT_POSITIF: { fr: "Montant strictement positif attendu.", en: "A strictly positive amount is expected." },
  NOTE_NON_MANUELLE: { fr: "{code} n'est pas une note à saisie manuelle.", en: "“{code}” is not a manually entered note." },
  NOTE_OBLIGATOIRE: { fr: "La note est obligatoire (5 caractères minimum).", en: "The note is required (5 characters minimum)." },
  NOTE_VIDE: { fr: "Saisissez au moins une valeur : une note vide ne s'enregistre pas.", en: "Enter at least one value: an empty note is not saved." },
  NOUVEAU_MDP_IDENTIQUE: { fr: "Le nouveau mot de passe doit être différent de l'ancien.", en: "The new password must differ from the old one." },
  NOUVEAU_MDP_TROP_COURT: { fr: "Le nouveau mot de passe doit comporter au moins 8 caractères.", en: "The new password must be at least 8 characters long." },
  ORGANISATION_INTROUVABLE: { fr: "Organisation introuvable.", en: "Organisation not found." },
  PAYS_INCONNU: { fr: "Pays inconnu : choisissez un pays du catalogue.", en: "Unknown country: choose one from the catalogue." },
  PERIODE_CLOTUREE: { fr: "Période clôturée.", en: "Period closed." },
  PERIODE_CLOTUREE_NON_GENEREE: { fr: "Période clôturée — écriture non générée.", en: "Period closed — entry not generated." },
  PERIODE_DEJA_CLOTUREE: { fr: "La période {periode} est déjà clôturée.", en: "Period {periode} is already closed." },
  PERIODE_INTROUVABLE: { fr: "Période introuvable.", en: "Period not found." },
  PERIODICITE_INCONNUE: { fr: "Périodicité inconnue : « mensuelle » ou « trimestrielle ».", en: "Unknown frequency: “monthly” or “quarterly”." },
  PROGRESSION_ILLISIBLE: { fr: "Progression illisible : {valeur}.", en: "Unreadable progress: {valeur}." },
  RAISON_SOCIALE_OBLIGATOIRE: { fr: "La raison sociale est obligatoire.", en: "The registered name is required." },
  RATTACHEMENT_REFUSE: { fr: "Rattachement refusé : {motif}", en: "Attachment refused: {motif}" },
  REGIME_INCONNU: { fr: "Régime inconnu.", en: "Unknown regime." },
  REGLAGE_REFUSE_HERITIERS: { fr: "Réglage refusé : {n} dossier(s) héritier(s) portent des pièces déjà validées sans auxiliaire — {detail}{suite}. Complétez-les d'abord, ou réglez ces dossiers explicitement.", en: "Setting refused: {n} inheriting file(s) hold entries already validated without a third party — {detail}{suite}. Complete them first, or set these files explicitly." },
  REGLAGE_REFUSE_PIECES: { fr: "Réglage refusé : {n} pièce(s) déjà validée(s) portent une ligne de tiers sans auxiliaire ({exemples}{suite}). Complétez-les d'abord — sinon la règle ne vaudrait que pour les pièces suivantes.", en: "Setting refused: {n} already validated entry(ies) carry a third-party line without an auxiliary ({exemples}{suite}). Complete them first — otherwise the rule would only apply to later entries." },
  REGLE_FISCALE_INCONNUE: { fr: "Règle fiscale inconnue : {id}.", en: "Unknown tax rule: {id}." },
  RETRAITEMENT_LIBELLE: { fr: "Libellé obligatoire : un retraitement doit pouvoir être justifié.", en: "A label is required: a restatement must be justifiable." },
  RETRAIT_LIGNE_INTROUVABLE: { fr: "Retrait refusé : cette ligne est introuvable.", en: "Removal refused: this line cannot be found." },
  RETRAIT_MOTIF: { fr: "Retrait refusé : il doit dire son motif (au moins 3 caractères).", en: "Removal refused: it must state its reason (at least 3 characters)." },
  RIEN_A_SCELLER: { fr: "Rien à sceller : la liasse ne porte aucune figure. Importez la balance N avant de sceller.", en: "Nothing to seal: the package carries no figure. Import the trial balance for year N before sealing." },
  SESSION_CABINET_INTROUVABLE: { fr: "Session cabinet introuvable.", en: "Firm session not found." },
  SESSION_INTROUVABLE: { fr: "Session introuvable.", en: "Session not found." },
  SOCIETE_INTROUVABLE: { fr: "Société introuvable.", en: "Company not found." },
  STATUT_INCONNU: { fr: "Statut inconnu : {statut}.", en: "Unknown status: {statut}." },
  TACHE_INCONNUE: { fr: "Tâche inconnue : {id}.", en: "Unknown task: {id}." },
  TIERS_AUTRE_SOCIETE: { fr: "Ce tiers appartient à une autre société.", en: "This third party belongs to another company." },
  TIERS_INTROUVABLE: { fr: "Tiers introuvable.", en: "Third party not found." },
  TVA_NON_CALCULABLE: { fr: "TVA non calculable sur ce dossier.", en: "VAT cannot be computed on this file." },
  TYPE_INCONNU: { fr: "Type inconnu.", en: "Unknown type." },
  DELETTRAGE_LIGNE_NON_LETTREE: { fr: "Retrait refusé : cette ligne n'est pas lettrée.", en: "Removal refused: this line is not lettered." },
  DELETTRAGE_MONTANT_NON_POSITIF: { fr: "Retrait refusé : « {montant} » n'est pas un montant positif.", en: "Removal refused: “{montant}” is not a positive amount." },
  DELETTRAGE_TROP_RETIRE: { fr: "Retrait refusé : {retire} FCFA demandés, {lettre} FCFA lettrés — on ne retire pas plus qu'il n'y a.", en: "Removal refused: {retire} FCFA requested, {lettre} FCFA lettered — one cannot remove more than there is." },
  REGISTRE_AUCUNE_REGLE: { fr: "Aucune règle « {code} » au registre.", en: "No “{code}” rule in the register." },
  REGISTRE_VERSION_INCONNUE: { fr: "Version inconnue pour {code} : {id}.", en: "Unknown version for {code}: {id}." },
  REGISTRE_UNE_SEULE_VERSION: { fr: "Retrait refusé : {code} n'a qu'une version — la retirer effacerait la règle au lieu de la corriger.", en: "Removal refused: {code} has a single version — removing it would erase the rule instead of correcting it." },
  OUBLI_MOTIF: { fr: "Oubli refusé : il doit dire son motif (au moins 3 caractères).", en: "Forgetfulness refused: it must state its reason (at least 3 characters)." },
  RESTAURATION_MOTIF: { fr: "Restauration refusée : elle doit dire son motif (au moins 3 caractères).", en: "Restoration refused: it must state its reason (at least 3 characters)." },
  CORBEILLE_VERSION_INCONNUE: { fr: "Version inconnue dans la corbeille : {id}.", en: "Unknown version in the bin: {id}." },
  OUBLI_TROP_TOT: { fr: "Oubli refusé : cette version est en corbeille depuis {jours} jour(s) — elle ne peut être oubliée qu'après {seuil} jours ({phrase}).", en: "Forgetfulness refused: this version has been in the bin for {jours} day(s) — it can only be forgotten after {seuil} days ({phrase})." },
  CORBEILLE_DEJA_AU_REGISTRE: { fr: "Cette version est déjà au registre : {id}.", en: "This version is already in the register: {id}." },
  RESTAURATION_CHEVAUCHEMENT: { fr: "Restauration refusée : {code} porte déjà une version {quand} — deux versions du même jour se chevaucheraient.", en: "Restoration refused: {code} already carries a version {quand} — two versions of the same day would overlap." },
  VERSION_SANS_DATE_EFFET: { fr: "sans date d'effet", en: "with no effective date" },
  VERSION_DU: { fr: "du {jour}", en: "dated {jour}" },
  VERSION_DATE_INVALIDE: { fr: "Date d'effet refusée : « {date} » n'est pas une date réelle au format AAAA-MM-JJ.", en: "Effective date refused: “{date}” is not a real date in YYYY-MM-DD format." },
  VERSION_TAUX_INVALIDE: { fr: "Taux refusé : « {taux} » — attendu un nombre entre 0 et 100.", en: "Rate refused: “{taux}” — expected a number between 0 and 100." },
  VERSION_DATE_PRISE: { fr: "Date refusée : la règle {code} {nom} ({taux} %) prend déjà effet {quand}.", en: "Date refused: rule {code} {nom} ({taux} %) already takes effect {quand}." },
  VERSION_SANS_DATE: { fr: "sans date", en: "with no date" },
  VERSION_SANS_DATE_LIBELLE: { fr: "sans date (toute période)", en: "no date (all periods)" },
  VERSION_AU: { fr: "au {date}", en: "on {date}" },
  VERSION_DATE_AVANT: { fr: "Date refusée : une nouvelle version ne peut pas prendre effet avant celle qu'elle remplace ({date}).", en: "Date refused: a new version cannot take effect before the one it replaces ({date})." },
  PLACEMENT_DATE_INVALIDE: { fr: "Date comptable invalide : « {date} ». Format attendu AAAA-MM-JJ.", en: "Invalid accounting date: “{date}”. Expected format YYYY-MM-DD." },
  PLACEMENT_HORS_EXERCICE: { fr: "La date {date} n'appartient à aucun exercice du dossier : {exercices}. Créez l'exercice correspondant ou choisissez une date dans ces bornes.", en: "Date {date} belongs to no financial year of the file: {exercices}. Create the matching financial year, or choose a date within those bounds." },
  PLACEMENT_PERIODE_CLOTUREE: { fr: "La période {periode} est clôturée : la date {date} n'est pas modifiable.", en: "Period {periode} is closed: date {date} cannot be changed." },
  PLACEMENT_RATTACHEE: { fr: "Écriture rattachée à {exercice}, période {periode}.", en: "Entry attached to {exercice}, period {periode}." },
  PLACEMENT_PERIODE_CREEE: { fr: "Période {periode} absente : elle sera créée dans {exercice}.", en: "Period {periode} missing: it will be created in {exercice}." },
  EXERCICES_AUCUN: { fr: "aucun exercice n'est défini", en: "no financial year is defined" },
  EXERCICES_CLOS: { fr: ", clos", en: ", closed" },
  TIERS_COMPTE_NON_TIERS: { fr: "le compte {compte} n'est pas un compte de tiers — un tiers ne se rattache qu'à un compte 40x ou 41x.", en: "account {compte} is not a third-party account — a third party only attaches to a 40x or 41x account." },
  TIERS_NATURE_INCOMPATIBLE: { fr: "le tiers {code} ({nature}) ne peut pas être rattaché au compte {compte} (compte {attendu}).", en: "third party {code} ({nature}) cannot be attached to account {compte} (account {attendu})." },
  PLACEMENT_EXERCICE_CLOS: { fr: "L'exercice {exercice} est clos : la date {date} n'est pas saisissable.", en: "Financial year {exercice} is closed: date {date} cannot be entered." },
  TIERS_INCONNU_DOSSIER: { fr: "tiers inconnu du dossier ({id}).", en: "third party unknown to the file ({id})." },
  NATURE_FOURNISSEUR: { fr: "fournisseur", en: "supplier" },
  NATURE_CLIENT: { fr: "client", en: "customer" },
  ASSIGNATION_UNE_LIGNE: { fr: "1 ligne du compte {compte} sera rattachée à {code} — {nom}.", en: "1 line on account {compte} will be attached to {code} — {nom}." },
  ASSIGNATION_LIGNES: { fr: "{n} lignes du compte {compte} seront rattachées à {code} — {nom}.", en: "{n} lines on account {compte} will be attached to {code} — {nom}." },
  OUBLI_DATE_ILLISIBLE: { fr: "date de retrait illisible — oubliable après vérification", en: "removal date unreadable — discardable after review" },
  OUBLI_POSSIBLE: { fr: "oubliable dès maintenant", en: "discardable now" },
  OUBLI_A_PARTIR: { fr: "oubliable à partir du {jour} (encore {jours} jour(s))", en: "discardable from {jour} ({jours} day(s) left)" },
  CORBEILLE_ENTREE: { fr: "{code} — version {quand} ({taux} %) retirée le {jour} — motif : {motif}", en: "{code} — version {quand} ({taux} %) removed on {jour} — reason: {motif}" },
  REGISTRE_UNE_VERSION: { fr: "1 version", en: "1 version" },
  REGISTRE_VERSIONS: { fr: "{n} versions", en: "{n} versions" },
  REGISTRE_DEPUIS: { fr: "depuis le {date}", en: "since {date}" },
  REGISTRE_TOUTE_PERIODE: { fr: "sur toute période", en: "for every period" },
  REGISTRE_EN_VIGUEUR: { fr: "{compte} · en vigueur au {jour} : {taux} % {depuis}", en: "{compte} · in force on {jour}: {taux} % {depuis}" },
  REGISTRE_AUCUNE_VIGUEUR: { fr: "{compte} · aucune version en vigueur au {jour}", en: "{compte} · no version in force on {jour}" },
  REGISTRE_DOUBLONS: { fr: "Deux versions portent la même date d'effet ({dates}) : une seule peut s'appliquer, la plus récente l'emporte en silence.", en: "Two versions carry the same effective date ({dates}): only one can apply, the latest wins silently." },
  VERSION_VERIFIEE: { fr: " · vérifiée", en: " · verified" },
  ANOMALIE_EXERCICE_INCONNU: { fr: "exercice inconnu", en: "unknown financial year" },
  ANOMALIE_PERIODE_INCONNUE: { fr: "période inconnue", en: "unknown period" },
  ANOMALIE_HORS_EXERCICE: { fr: "exercice {exercice} ({debut} → {fin})", en: "financial year {exercice} ({debut} → {fin})" },
  ANOMALIE_HORS_PERIODE: { fr: "période {periode}", en: "period {periode}" },
} as const;

type CodeRefus = keyof typeof REFUS;

/**
 * Remplit les `{places}` d'un message. Une place non fournie est laissée
 * **visible** (`{compte}`) plutôt que remplacée par du vide : un refus qui perd
 * son numéro de compte n'aide personne.
 */
function remplir(modele: string, params?: Record<string, string | number>): string {
  if (!params) return modele;
  return modele.replace(/\{(\w+)\}/g, (entier, cle: string) =>
    Object.prototype.hasOwnProperty.call(params, cle) ? String(params[cle]) : entier);
}

/**
 * La langue du dossier, ré-exportée pour les modules qui n'importent que la
 * table des refus.
 *
 * La lecture elle-même vit dans `i18n` depuis la P201 : `store` la branche une
 * fois au chargement. L'importer directement ici créait le cycle
 * `store → periods → refusAction → store`, qui faisait tomber `NOW`.
 */
export { langueDuDossier };

/** Le message d'un refus, dans la langue du dossier (ou celle qu'on impose). */
export function messageRefus(code: CodeRefus, params?: Record<string, string | number>, langue?: Langue): string {
  const entree = REFUS[code];
  if (!entree) return code;
  return remplir(entree[langue ?? langueDuDossier()] ?? entree.fr, params);
}
