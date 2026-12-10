import type { Langue } from "./i18n";

// Les descriptions reconnues sont des valeurs du catalogue de plans, pas des
// données à réécrire : une valeur ajoutée ou modifiée ailleurs reste intacte.
const ANGLAIS: Record<string, string> = {
  "Essai": "Trial",
  "1 cabinet": "1 firm",
  "3 utilisateurs": "3 users",
  "Tous les modules": "All modules",
  "14 jours": "14 days",
  "50 entreprises clientes": "50 client companies",
  "5 utilisateurs": "5 users",
  "Comptabilité + Fiscalité": "Accounting + Tax",
  "Documents & OCR": "Documents & OCR",
  "Entreprises illimitées": "Unlimited companies",
  "15 utilisateurs": "15 users",
  "États financiers + IA": "Financial statements + AI",
  "Conformité & rapports": "Compliance & reports",
  "Portail client": "Client portal",
  "Tout illimité": "Unlimited everything",
  "Multi-pays OHADA": "Multi-country OHADA",
  "API & intégrations": "API & integrations",
  "Support dédié": "Dedicated support",
};

export function texteTarif(texte: string, langue: Langue = "fr"): string {
  return langue === "en" && Object.prototype.hasOwnProperty.call(ANGLAIS, texte) ? ANGLAIS[texte] : texte;
}
