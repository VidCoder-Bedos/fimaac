// ============================================================================
// FIMAAC — P67 : un seul calendrier d'échéances
//
// Le produit avait deux calendriers : celui du Centre des obligations (catalogue
// Togo, reports aux jours ouvrés, périodicité TVA du dossier) et `taxDeadlines`,
// trois lignes posées par le seed que le tableau de bord prenait pour la vérité.
// Résultat : « En retard : 0 » à l'accueil, douze retards au Centre.
//
// « La même grandeur ne se calcule qu'une fois » (P53). Ce module est le point
// unique : il génère les instances réglementaires du périmètre, les résume avec
// `summarizeObligations` (déjà écrit, déjà testé) et rend les compteurs que
// l'accueil et la fiche société affichent.
//
// `taxDeadlines` reste une collection de **suivi manuel** (statut, agent) : on
// cesse de s'en servir comme d'un calendrier, on ne la supprime pas.
// ============================================================================
import {
  companyProfileFrom,
  generateObligationInstances,
  summarizeObligations,
  type ObligationInstance,
  type ObligationSummary,
} from "./obligations";
import type { Company } from "./types";

/** Statuts qui signifient « traité » : une échéance déposée n'est plus à faire. */
export const SOLDEE: ReadonlySet<string> = new Set(["paye", "depose"]);

/** Nombre de jours sous lequel une échéance est « urgente ». */
export const JOURS_URGENT = 7;

export interface CalendrierInput {
  /** Sociétés du périmètre (déjà filtrées par droits). */
  companies: Pick<Company, "id" | "name" | "tradeName" | "legalForm" | "taxRegime" | "vatPayer" | "sector" | "capital" | "tvaPeriodicity">[];
  /** Salariés du dossier : décide des obligations sociales. */
  employees: { companyId: string }[];
  /** P18 — jours fériés exceptionnels déclarés (date ISO → libellé). */
  holidays?: Record<string, string>;
  /** Date de référence (ISO, AAAA-MM-JJ). */
  today: string;
  /** Nombre de mois couverts à partir du mois courant (défaut 3). */
  horizonMois?: number;
}

export interface CalendrierReglementaire {
  instances: ObligationInstance[];
  summary: ObligationSummary;
  /** Échéances en retard (statut réglementaire, pas un champ saisi). */
  enRetard: number;
  /** Échéances à venir dans les `JOURS_URGENT` jours, hors retard. */
  urgents: number;
  /** Échéances restant à faire, triées par date. */
  prochaines: ObligationInstance[];
  fenetre: { from: string; until: string };
}

/**
 * Fenêtre du calendrier : du 1er du mois courant à la fin du mois
 * `horizonMois` mois plus loin. On part du 1er — et non du jour même — pour que
 * les échéances déjà passées du mois restent visibles et comptées en retard.
 */
export function fenetreDuCalendrier(today: string, horizonMois = 3): { from: string; until: string } {
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(String(today ?? "")) ? String(today) : new Date().toISOString().slice(0, 10);
  const [y, m] = iso.split("-").map(Number);
  const mois = Math.max(1, Math.round(horizonMois));
  const from = new Date(Date.UTC(y, m - 1, 1));
  const until = new Date(Date.UTC(y, m - 1 + mois, 0));
  return { from: from.toISOString().slice(0, 10), until: until.toISOString().slice(0, 10) };
}

const joursEntre = (a: string, b: string): number =>
  Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

/**
 * Le calendrier réglementaire du périmètre, et ses compteurs.
 *
 * Les sociétés sans salarié n'ont pas d'obligations sociales, celles sans
 * véhicule n'ont pas de vignette : le profil est dérivé des mêmes règles que le
 * Centre des obligations (`companyProfileFrom`), pas recopié.
 */
export function calendrierReglementaire(input: CalendrierInput): CalendrierReglementaire {
  const today = /^\d{4}-\d{2}-\d{2}$/.test(String(input.today ?? "")) ? String(input.today) : new Date().toISOString().slice(0, 10);
  const fenetre = fenetreDuCalendrier(today, input.horizonMois ?? 3);
  const holidays = input.holidays ?? {};

  const instances: ObligationInstance[] = [];
  for (const c of input.companies) {
    const profile = companyProfileFrom(c, {
      hasEmployees: input.employees.some((e) => e.companyId === c.id),
      isTransporter: c.sector === "transport",
    });
    instances.push(
      ...generateObligationInstances(c.id, c.tradeName || c.name, profile, {
        from: fenetre.from,
        until: fenetre.until,
        today,
        holidays,
        // P49 — les échéances TVA suivent la périodicité déclarée du dossier.
        tvaPeriodicite: c.tvaPeriodicity ?? "mensuelle",
      }),
    );
  }

  const summary = summarizeObligations(instances, { today, from: fenetre.from, until: fenetre.until });
  const limite = new Date(`${today}T00:00:00Z`);
  limite.setUTCDate(limite.getUTCDate() + JOURS_URGENT);
  const limiteIso = limite.toISOString().slice(0, 10);

  const nonSoldees = instances.filter((i) => !SOLDEE.has(i.status));
  return {
    instances,
    summary,
    enRetard: summary.overdue,
    urgents: nonSoldees.filter((i) => i.status !== "en_retard" && i.dueDate >= today && i.dueDate <= limiteIso).length,
    prochaines: [...nonSoldees].sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.companyName.localeCompare(b.companyName)),
    fenetre,
  };
}

/** Nombre de jours (négatif = en retard) avant une échéance. */
export function joursAvant(echeance: string, today: string): number {
  return joursEntre(today, echeance);
}
