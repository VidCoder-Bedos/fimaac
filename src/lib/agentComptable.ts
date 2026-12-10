import type { DBState, User } from "./types";
import { hasPermission } from "./permissions";
import { companiesForUser } from "./scope";

interface EtapeAgent {
  id: string;
  titre: string;
  detail: string;
  nombre: number;
  lien: string;
  action: string;
}

/** Suggestions indicatives à partir des données du dossier, sans mutation ni IA générative. */
export function etapesAgentComptable(db: DBState, user: User | null | undefined, companyId: string): EtapeAgent[] {
  if (!user || !companiesForUser(db, user).some((company) => company.id === companyId)) return [];
  const etapes: EtapeAgent[] = [];
  if (hasPermission(user.role, "documents.read")) {
    const docs = db.documents.filter((doc) => doc.companyId === companyId && doc.docStatus !== "archive" && doc.status !== "archived");
    etapes.push({ id: "classement", titre: "Classer les pièces", nombre: docs.filter((doc) => !doc.folder || doc.docStatus === "non_classe").length, detail: "Pièces sans dossier ou indiquées non classées. Vérifiez le classement manuellement.", lien: "/app/documents", action: "Ouvrir les documents" });
    etapes.push({ id: "lecture", titre: "Contrôler la lecture", nombre: docs.filter((doc) => !doc.extraction || !doc.extraction.readable || Object.values(doc.extraction.readability ?? {}).some((field) => field.status === "uncertain" || field.status === "unreadable")).length, detail: "Pièces sans extraction lisible ou avec des zones incertaines ou illisibles. Une lecture locale consultative est proposée dans l’aperçu, sans remplir automatiquement ces champs.", lien: "/app/documents", action: "Vérifier les pièces" });
  }
  if (hasPermission(user.role, "accounting.read")) {
    etapes.push({ id: "ecritures", titre: "Examiner les écritures", nombre: db.entries.filter((entry) => entry.companyId === companyId && (entry.status === "draft" || entry.status === "in_review")).length, detail: "Brouillons et écritures en revue ; leur présence ne garantit ni leur équilibre ni leur conformité.", lien: "/app/comptabilite?onglet=entries", action: "Ouvrir les écritures" });
    etapes.push({ id: "reglements", titre: "Suivre les règlements", nombre: db.bankTransactions.filter((transaction) => transaction.companyId === companyId && !transaction.reconciled).length, detail: "Transactions bancaires non rapprochées : elles ne sont pas nécessairement impayées. Vérifiez également les encours par tiers.", lien: "/app/banque", action: "Ouvrir la banque" });
  }
  if (hasPermission(user.role, "tax.read")) {
    etapes.push({ id: "fiscalite", titre: "Examiner les déclarations", nombre: db.taxDeclarations.filter((declaration) => declaration.companyId === companyId && ["pending", "in_progress", "ready", "overdue"].includes(declaration.status)).length, detail: "Déclarations enregistrées en attente, en cours, prêtes ou en retard. Ce décompte ne détecte pas les déclarations manquantes ; règles et dépôt sont à vérifier.", lien: "/app/fiscalite?onglet=deadlines", action: "Ouvrir les déclarations" });
  }
  return etapes;
}

export const texteAgentComptable = {
  titre: "Assistant comptable — suivi du dossier",
  aide: "Contrôles indicatifs fondés sur les données enregistrées, pas une analyse IA des pièces. Aucune action ni écriture n'est créée par cet assistant.",
  limites: "Les propositions automatiques d’écriture et le dépôt fiscal ne sont pas disponibles ici. La lecture locale est consultative et accessible depuis l’aperçu de la pièce. Les vérifications et décisions restent humaines.",
  aucun: "Aucune étape accessible avec vos droits.",
};
