// FIMAAC — Catalogue des demandes client (formalités, actes, services)
import type { Langue } from "./i18n";
// Chaque acte définit un schéma de champs dynamiques (formulaire adaptatif).
export type FieldType = "text" | "number" | "year" | "date" | "select" | "textarea" | "amount";

export interface FieldDef {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: string[];
  placeholder?: string;
  half?: boolean; // moitié de largeur
}

export interface ActeDef {
  id: string;
  family: string;
  label: string;
  icon: string;
  desc: string;
  fields: FieldDef[];
}

/** Tonalités de badge disponibles dans le design system (évite un import croisé UI). */
type BadgeToneName = "indigo" | "emerald" | "amber" | "rose" | "sky" | "slate" | "violet";

export const FAMILIES: { id: string; label: string; icon: string }[] = [
  { id: "cartes", label: "Cartes & Immatriculation", icon: "contact" },
  { id: "attestations", label: "Attestations fiscales", icon: "scroll" },
  { id: "quitus", label: "Quitus & Visa", icon: "verified" },
  { id: "marches", label: "Marchés publics & Appels d'offres", icon: "landmark" },
  { id: "transfert", label: "Transfert de fonds", icon: "landmark" },
  { id: "formalites", label: "Autres formalités administratives", icon: "folder" },
  { id: "comptable", label: "Services comptables & fiscaux", icon: "chart" },
  { id: "documents", label: "Documents & Rendez-vous", icon: "calendar" },
];

const Y = (n: number): FieldDef[] =>
  Array.from({ length: n }, (_, i) => ({
    key: `annee${i + 1}`,
    label: `Année ${i + 1}`,
    type: "year" as FieldType,
    required: true,
    half: true,
    placeholder: "2026",
  }));

const BANKS: FieldDef[] = [
  { key: "banque1", label: "Banque 1", type: "text", required: true, half: true, placeholder: "Ecobank" },
  { key: "compte1", label: "N° de compte 1", type: "text", required: true, half: true },
  { key: "banque2", label: "Banque 2", type: "text", half: true, placeholder: "Orabank" },
  { key: "compte2", label: "N° de compte 2", type: "text", half: true },
  { key: "banque3", label: "Banque 3", type: "text", half: true, placeholder: "UTB" },
  { key: "compte3", label: "N° de compte 3", type: "text", half: true },
  { key: "montant", label: "Montant (FCFA)", type: "amount", required: true, half: true, placeholder: "5000000" },
  { key: "objet", label: "Objet du transfert", type: "text", required: true, half: true },
];

export const ACTES: ActeDef[] = [
  // A — Cartes & immatriculation
  { id: "cif", family: "cartes", label: "Carte d'immatriculation fiscale (CIF)", icon: "contact", desc: "Carte CIF — précisez les années", fields: Y(2) },
  { id: "cfe", family: "cartes", label: "Renouvellement carte CFE", icon: "tag", desc: "Cotisation foncière des entreprises", fields: [{ key: "annee", label: "Année", type: "year", required: true, half: true, placeholder: "2026" }] },
  // B — Attestations fiscales
  { id: "domiciliation", family: "attestations", label: "Attestation de domiciliation fiscale", icon: "house", desc: "Justificatif de domiciliation fiscale", fields: [{ key: "annee", label: "Année", type: "year", required: true, half: true, placeholder: "2026" }] },
  { id: "regularite", family: "attestations", label: "Attestation de régularité fiscale", icon: "scroll", desc: "Usage : appel d'offres, transfert de fonds, autres", fields: [{ key: "usage", label: "Usage", type: "select", required: true, options: ["Appel d'offres", "Transfert de fonds", "Commandes publiques", "Autres"] }, { key: "annee", label: "Année", type: "year", required: true, half: true, placeholder: "2026" }] },
  { id: "non_imposition", family: "attestations", label: "Attestation de non-imposition", icon: "file", desc: "Atteste l'absence d'imposition", fields: [{ key: "annee", label: "Année", type: "year", required: true, half: true, placeholder: "2026" }] },
  { id: "certificat_imposition", family: "attestations", label: "Certificat d'imposition", icon: "receipt", desc: "Précisez jusqu'à 3 années", fields: Y(3) },
  // C — Quitus & visa
  { id: "quitus", family: "quitus", label: "Quitus fiscal", icon: "verified", desc: "Précisez les années", fields: Y(2) },
  { id: "visa", family: "quitus", label: "Visa (commandes publiques / appel d'offres)", icon: "bookmark", desc: "Visa administratif", fields: [{ key: "usage", label: "Usage", type: "select", required: true, options: ["Commandes publiques", "Appel d'offres", "Autres"] }, { key: "reference", label: "Référence du document", type: "text", placeholder: "N° marché" }] },
  // D — Marchés publics & appels d'offres
  { id: "appel_offres", family: "marches", label: "Appel d'offres", icon: "megaphone", desc: "Participation à un appel d'offres", fields: [{ key: "objet", label: "Objet du marché", type: "text", required: true }, { key: "usage", label: "Type de document requis", type: "select", options: ["Visa", "Attestation de régularité fiscale", "Quitus fiscal", "Autres"] }] },
  { id: "commandes_publiques", family: "marches", label: "Commandes publiques", icon: "landmark", desc: "Marché / commande publique", fields: [{ key: "objet", label: "Objet", type: "text", required: true }, { key: "visa", label: "Visa requis ?", type: "select", options: ["Oui", "Non"], half: true }] },
  // E — Transfert de fonds
  { id: "transfert_fonds", family: "transfert", label: "Transfert de fonds", icon: "landmark", desc: "Transfert — banques et comptes", fields: BANKS },
  // F — Autres formalités
  { id: "autres_formalites", family: "formalites", label: "Autres formalités administratives", icon: "folder", desc: "Décrivez la formalité souhaitée", fields: [{ key: "description", label: "Description de la formalité", type: "textarea", required: true }] },
  // G — Services comptables & fiscaux
  { id: "rapport_comptable", family: "comptable", label: "Rapport comptable", icon: "chart", desc: "Rapport comptable périodique", fields: [{ key: "type", label: "Type de rapport", type: "select", required: true, options: ["Balance", "Grand livre", "Compte de résultat", "Bilan"] }, { key: "periode", label: "Période / exercice", type: "text", required: true, placeholder: "2026" }] },
  { id: "rapport_fiscal", family: "comptable", label: "Rapport fiscal", icon: "receipt", desc: "TVA, IS, etc.", fields: [{ key: "type", label: "Type", type: "select", required: true, options: ["TVA", "IS / Acompte", "Retenues (TPA/TSPP)", "Autres"] }, { key: "exercice", label: "Exercice", type: "year", required: true, half: true, placeholder: "2026" }] },
  { id: "situation_fiscale", family: "comptable", label: "Situation fiscale", icon: "trend", desc: "Situation fiscale à jour", fields: [{ key: "exercice", label: "Exercice", type: "year", required: true, half: true, placeholder: "2026" }] },
  { id: "releve_echeances", family: "comptable", label: "Relevé / état des échéances", icon: "calendar", desc: "Échéances à venir", fields: [{ key: "periode", label: "Période", type: "text", placeholder: "Trimestre 1" }] },
  { id: "diagnostic", family: "comptable", label: "Diagnostic / audit express", icon: "search", desc: "Revue comptable rapide", fields: [{ key: "objet", label: "Objet", type: "textarea", placeholder: "Précisez le périmètre" }] },
  // H — Documents & rendez-vous
  { id: "duplicata", family: "documents", label: "Duplicata de document(s)", icon: "file", desc: "Copie de document", fields: [{ key: "type_doc", label: "Type de document", type: "select", required: true, options: ["Bulletin de paie", "Déclaration TVA", "Déclaration IS", "Facture", "Liasse fiscale", "Autres"] }, { key: "annee", label: "Année", type: "year", half: true, placeholder: "2026" }] },
  { id: "rdv", family: "documents", label: "Consultation / Rendez-vous", icon: "calendar", desc: "Demander un rendez-vous", fields: [{ key: "date", label: "Date souhaitée", type: "date", required: true, half: true }, { key: "format", label: "Format", type: "select", options: ["Présentiel", "Visioconférence", "Téléphone"], half: true }, { key: "motif", label: "Motif", type: "textarea", required: true }] },
  { id: "conseil", family: "documents", label: "Conseil fiscal", icon: "idea", desc: "Accompagnement / conseil", fields: [{ key: "objet", label: "Objet", type: "textarea", required: true }] },
];

export function acteById(id: string): ActeDef | undefined {
  return ACTES.find((a) => a.id === id);
}

/**
 * P199 — une demande client a six états. Le **ton** est une présentation, le
 * **libellé** est un mot : il se dit dans la langue du dossier, et un état
 * inconnu s'affiche tel qu'il est enregistré.
 */
export const STATUS_TONES: Record<string, BadgeToneName> = {
  soumise: "amber",
  prise_en_charge: "sky",
  en_traitement: "violet",
  livree: "emerald",
  archivee: "slate",
  rejetee: "rose",
};

const STATUS_LABELS: Record<string, { fr: string; en: string }> = {
  soumise: { fr: "Soumise", en: "Submitted" },
  prise_en_charge: { fr: "Prise en charge", en: "Taken on" },
  en_traitement: { fr: "En traitement", en: "In progress" },
  livree: { fr: "Livrée", en: "Delivered" },
  archivee: { fr: "Archivée", en: "Archived" },
  rejetee: { fr: "Rejetée", en: "Rejected" },
};

/** L'état d'une demande client, dans la langue du dossier ; inconnu → tel quel. */
export function libelleStatutDemande(status: string, langue: Langue = "fr"): string {
  const l = STATUS_LABELS[status];
  return l ? l[langue === "en" ? "en" : "fr"] : status;
}
