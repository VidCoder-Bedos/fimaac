// ============================================================================
// FIMAAC — P65 : clore un exercice, ce n'est pas clore douze périodes
//
// `FiscalYear.status` existait depuis toujours, `resolveAccountingDate` savait
// refuser une date d'exercice clos (P9)… et **rien** dans le produit ne mettait
// cet état : un exercice ne se clôturait pas, il s'éteignait à la fin de son
// calendrier. Douze périodes closes ne valent pourtant pas un exercice clos :
// une clôture d'exercice se prononce sur un dossier complet.
//
// Ce module est **pur** : il dit ce qui bloque et ce qui mérite d'être su, il
// n'écrit rien. Le geste lui-même (audit, statut) est dans `actions.ts`.
// ============================================================================
import type { AccountingPeriod, FiscalYear } from "./types";

export interface ControleClotureExercice {
  exercice: FiscalYear;
  /** Vrai si l'exercice peut être clos : aucun blocage. */
  ok: boolean;
  /** Ce qui empêche la clôture, en clair. */
  blocages: string[];
  /** Ce qui ne l'empêche pas mais change ce que la clôture signifie. */
  avertissements: string[];
  /** Libellés des périodes encore ouvertes (toutes, l'affichage tronque). */
  periodesOuvertes: string[];
  /** Numéros des écritures encore non validées dans les bornes. */
  brouillons: string[];
  /** Nombre d'écritures de l'exercice (bornes incluses), toutes situations. */
  ecritures: number;
  /** Déclarations IS trouvées pour l'exercice. */
  declarations: number;
}

export interface ControleClotureExerciceInput {
  exercice: FiscalYear;
  /** Périodes du dossier (le module filtre sur l'exercice et la société). */
  periodes: AccountingPeriod[];
  /** Écritures du dossier (le module filtre sur les bornes et la société). */
  entries: { companyId: string; number: string; date: string; status: string }[];
  /** Déclarations du dossier (le module ne retient que l'IS de l'exercice). */
  declarations: { companyId: string; taxCode: string; periodLabel: string }[];
}

const MAX_NOMS = 4;
const liste = (valeurs: string[], max = MAX_NOMS) =>
  `${valeurs.slice(0, max).join(", ")}${valeurs.length > max ? ` et ${valeurs.length - max} autre(s)` : ""}`;

/**
 * Année d'exercice d'un libellé de déclaration IS : « Exercice 2026 » comme
 * « Exercice 2025-2026 » se lisent sur l'année de **début** (convention P55/P58).
 */
function anneeDeLibelle(label: string): number | null {
  const m = /Exercice\s*(\d{4})/.exec(label);
  if (!m) return null;
  const n = Number.parseInt(m[1], 10);
  return Number.isFinite(n) ? n : null;
}

export function controlerClotureExercice(input: ControleClotureExerciceInput): ControleClotureExercice {
  const { exercice } = input;
  const companyId = exercice.companyId;
  const blocages: string[] = [];
  const avertissements: string[] = [];

  const periodes = input.periodes.filter(
    (p) => p.companyId === companyId && (p.fiscalYearId === exercice.id
      || (p.startDate >= exercice.startDate && p.endDate <= exercice.endDate)),
  );
  const periodesOuvertes = periodes.filter((p) => p.status !== "closed").map((p) => p.label);

  if (periodes.length === 0) {
    blocages.push(
      `Aucune période n'est définie pour ${exercice.label} : créez les périodes de l'exercice avant de le clore — on ne clôt pas ce qu'on ne peut pas prouver.`,
    );
  } else if (periodesOuvertes.length > 0) {
    blocages.push(
      `${periodesOuvertes.length} période(s) encore ouverte(s) : ${liste(periodesOuvertes)}. Clôturez-les (ou justifiez leur ouverture) avant de clore ${exercice.label}.`,
    );
  }

  const entries = input.entries.filter(
    (e) => e.companyId === companyId && e.date >= exercice.startDate && e.date <= exercice.endDate,
  );
  const brouillons = entries.filter((e) => e.status !== "validated").map((e) => `${e.number} (${e.status})`);
  if (brouillons.length > 0) {
    blocages.push(
      `${brouillons.length} écriture(s) non validée(s) dans ${exercice.label} : ${liste(brouillons)}. Validez-les ou rejetez-les explicitement — une clôture ne gèle pas des brouillons.`,
    );
  }

  const annee = Number.parseInt(String(exercice.startDate).slice(0, 4), 10);
  const declarations = input.declarations.filter(
    (d) => d.companyId === companyId && d.taxCode === "IS" && anneeDeLibelle(d.periodLabel) === annee,
  );
  if (declarations.length === 0) {
    avertissements.push(
      `Aucune déclaration IS pour ${exercice.label} : la liasse ne sera rapprochée d'aucune déclaration déposée (régime exonéré ou exercice de préparation).`,
    );
  }
  if (entries.length === 0) {
    avertissements.push(
      `Aucune écriture dans ${exercice.label} : la clôture est possible, mais la liasse de cet exercice sera vide.`,
    );
  }

  return {
    exercice,
    ok: blocages.length === 0,
    blocages,
    avertissements,
    periodesOuvertes,
    brouillons,
    ecritures: entries.length,
    declarations: declarations.length,
  };
}
