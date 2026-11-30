// ============================================================================
// FIMAAC — Lecture d'une balance 6 colonnes (P22)
//
// Constat d'audit (§F, point 22) : `parseBalance6` gardait son **propre**
// lecteur, distinct de l'import robuste P0-4, et il faisait exactement ce que
// l'audit reprochait ailleurs :
//   · disposition supposée en dur — « SD N, SC N, SD N-1, SC N-1 » — donc une
//     balance « Débit / Crédit / Solde débiteur / Solde créditeur » était lue de
//     travers et produisait des soldes faux, sans un mot ;
//   · toute ligne dont le code ne commençait pas par un chiffre était jetée en
//     silence (comptes collectors, lignes de total, préfixes) ;
//   · un fichier incompris renvoyait une balance **vide**, indistinguable d'un
//     dossier sans activité.
//
// Ici : détection par les en-têtes, repli positionnel **annoncé**, lignes
// écartées **listées avec leur motif**, et refus explicite si rien n'est lisible.
// La grille est passée en argument : aucune dépendance au fichier, donc testable.
// ============================================================================

import { parseAmount as montantExact } from "./balanceImport";
import { chercherEntetesBalance, normalizeHeader as normaliserEnteteBrut, type EntetesBalance } from "./balanceEntetes";

/**
 * P69 — un seul jugement sur un montant.
 *
 * Ce module avait sa **propre** normalisation d'en-tête et son **propre**
 * lecteur de montant, à côté de `balanceImport` : deux `normalizeHeader`
 * identiques au caractère près, et deux `parseAmount` qui ne jugeaient pas
 * pareil (`500 000 D` valait 500 000 ici et rien là-bas ; `12,345` valait
 * 12 345 là-bas et **12** ici). Les primitives sont désormais importées du
 * noyau ; il ne reste ici qu'un adaptateur, et un test interdit qu'une seconde
 * implémentation revienne.
 */
export const normalizeHeader = normaliserEnteteBrut;

interface Balance6Row {
  code: string;
  label: string;
  debit: number;
  credit: number;
}

interface Balance6Subtotal {
  label: string;
  debit: number;
  credit: number;
}

interface Balance6Mapping {
  code: number;
  label: number;
  /** Colonnes de l'exercice N, dans l'ordre débit puis crédit. */
  debitN: number;
  creditN: number;
  /** Colonnes de l'exercice N-1. */
  debitN1: number;
  creditN1: number;
  /** Colonnes « solde » signées, si la balance en fournit (repli débit/crédit). */
  soldeN: number;
  soldeN1: number;
}

interface Balance6GridResult {
  ok: boolean;
  n: Balance6Row[];
  n1: Balance6Row[];
  subtotals: Balance6Subtotal[];
  headerRow: number | null;
  mapping: Balance6Mapping;
  layout: "entetes" | "positionnel" | "solde";
  signals: string[];
  warnings: string[];
  errors: string[];
  totals: { debitN: number; creditN: number; debitN1: number; creditN1: number; ecartN: number; ecartN1: number };
  rejected: { row: number; reason: string; values: string[] }[];
}

const EMPTY_MAPPING: Balance6Mapping = {
  code: -1, label: -1, debitN: -1, creditN: -1, debitN1: -1, creditN1: -1, soldeN: -1, soldeN1: -1,
};

/**
 * Adaptateur : `balance6` travaille en francs entiers et sur `{value, ok}`
 * (une cellule vide n'est pas une erreur), là où le noyau rend un nombre exact
 * ou `null`. **Aucune règle de lecture ici** — seulement l'arrondi et le
 * contrat d'appel.
 */
export function parseAmount(value: unknown): { value: number; ok: boolean } {
  if (value == null) return { value: 0, ok: true };
  const brut = String(value).replace(/\s/g, "");
  if (brut === "" || /^-+$/.test(brut)) return { value: 0, ok: true };
  const n = montantExact(value);
  if (n === null) return { value: 0, ok: false };
  return { value: Math.round(n), ok: true };
}

/** Un montant « vide » (ni chiffre, ni signe) ne compte pas comme une donnée. */
function blank(value: unknown): boolean {
  return value == null || String(value).replace(/\s/g, "") === "";
}

const isTotalLabel = (label: string) => /total|sous.?total|classe|report|cumul|^sous total/i.test(label);

/**
 * P72 — la lecture des en-têtes est unique (`balanceEntetes.ts`). Ce module-ci
 * projette sur sa forme à huit colonnes : soldes par côté d'abord (une balance
 * de soldes ne donne pas les mêmes chiffres qu'une balance de mouvements), puis
 * mouvements, puis colonne signée — et **jamais** une position supposée quand
 * un en-tête a été reconnu.
 */
function mappingDepuisEntetes(e: EntetesBalance): {
  mapping: Balance6Mapping;
  layout: Balance6GridResult["layout"];
  period: string;
} {
  const { soldeDebitN: sdN, soldeCreditN: scN, soldeDebitN1: sdN1, soldeCreditN1: scN1 } = e;
  const { mouvementDebitN: mdN, mouvementCreditN: mcN, mouvementDebitN1: mdN1, mouvementCreditN1: mcN1 } = e;

  if (sdN >= 0 || scN >= 0) {
    return {
      mapping: {
        code: e.code, label: e.label,
        debitN: sdN, creditN: scN, debitN1: sdN1, creditN1: scN1,
        // Colonne signée unique : `debitN` reste vide et le signe décide.
        soldeN: sdN >= 0 ? sdN : scN,
        soldeN1: sdN1 >= 0 ? sdN1 : scN1,
      },
      layout: "solde",
      period: sdN1 >= 0 || scN1 >= 0 ? "soldes N et N-1" : "soldes N",
    };
  }
  if (mdN >= 0 || mcN >= 0) {
    return {
      mapping: { code: e.code, label: e.label, debitN: mdN, creditN: mcN, debitN1: mdN1, creditN1: mcN1, soldeN: -1, soldeN1: -1 },
      layout: "entetes",
      period: "mouvements N",
    };
  }
  // « Montant », « Balance », « Solde » : une colonne signée, que les deux
  // lecteurs ignorent aujourd'hui — ils retombaient sur une position supposée.
  if (e.soldeSigneN >= 0) {
    return {
      mapping: {
        code: e.code, label: e.label,
        debitN: -1, creditN: e.soldeSigneN, debitN1: -1, creditN1: e.soldeSigneN1,
        soldeN: e.soldeSigneN, soldeN1: e.soldeSigneN1,
      },
      layout: "solde",
      period: e.soldeSigneN1 >= 0 ? "soldes signés N et N-1" : "solde signé N",
    };
  }
  return { mapping: { ...EMPTY_MAPPING, code: e.code, label: e.label }, layout: "entetes", period: "aucune" };
}

export function parseBalance6Grid(grid: string[][]): Balance6GridResult {
  const signals: string[] = [];
  const warnings: string[] = [];
  const errors: string[] = [];
  const rejected: { row: number; reason: string; values: string[] }[] = [];

  // 1) Chercher une ligne d'en-têtes dans les quinze premières lignes — même
  //    lecture que `balanceImport`, avec au moins une colonne de montants.
  const trouve = chercherEntetesBalance(grid, (e) => e.montants > 0);
  const headerRow: number | null = trouve ? trouve.index : null;
  const hints = trouve ? trouve.entetes : null;

  let mapping: Balance6Mapping = { ...EMPTY_MAPPING };
  let layout: Balance6GridResult["layout"] = "positionnel";
  let described = "";
  /** P90 — repli impossible : le fichier n'a pas la forme d'une balance. */
  let repliTropEtroit = false;

  if (hints) {
    const built = mappingDepuisEntetes(hints);
    mapping = built.mapping;
    layout = built.layout;
    described = built.period;
    signals.push(`En-têtes reconnus ligne ${headerRow! + 1} (${hints.montants} colonne(s) de montants).`);
    // P89 — les colonnes d'un exercice antérieur à N-1 sont nommées, jamais lues.
    if (hints.ignorees.length) {
      const entete = grid[headerRow!] || [];
      const noms = hints.ignorees.map((i) => `« ${String(entete[i] ?? "").trim()} »`).join(", ");
      warnings.push(`Colonne(s) d'un exercice antérieur à N-1 ignorée(s) : ${noms} — un exercice N-2 n'est pas l'exercice courant.`);
      const aucuneCourante = mapping.debitN < 0 && mapping.creditN < 0 && mapping.soldeN < 0;
      if (aucuneCourante) {
        errors.push(
          "Aucune colonne de l'exercice courant : seules des colonnes d'un exercice antérieur (N-2 ou plus ancien) ont été reconnues.",
        );
      }
    }
    if (layout === "solde") {
      warnings.length === 0 && signals.push(`Balance des soldes lue (${described}).`);
    } else if (layout === "entetes") {
      warnings.push(
        "Aucune colonne de solde (débiteur/créditeur) : les colonnes de mouvements sont utilisées comme soldes. "
        + "Une balance de mouvements ne donne pas les soldes d'un bilan — vérifiez avant de produire la liasse.",
      );
    } else {
      errors.push("En-têtes détectés mais aucune colonne de montant exploitable (ni débit/crédit, ni solde).");
    }
    if (mapping.debitN1 < 0 && mapping.creditN1 < 0) {
      warnings.push("Aucune colonne N-1 reconnue : l'exercice précédent sera vide (les contrôles comparatifs seront sans objet).");
    }
  } else {
    // P90 — le repli positionnel ne devine pas le côté.
    //
    // Il supposait toujours six colonnes, quelle que soit la largeur du fichier :
    // une balance « Compte · Libellé · Solde signé » (trois colonnes) voyait son
    // signe jeté (`Math.abs`) et **tous ses crédits devenaient des débits** —
    // 4011 Fournisseurs à « -774 000 » sortait à 774 000 au débit. Et un fichier
    // d'une ou deux colonnes était lu comme s'il en avait six.
    const largeur = grid.reduce((w, r) => Math.max(w, (r || []).length), 0);
    // Deux colonnes : « Compte · Montant ». Trois : « Compte · Libellé · Montant ».
    const indexMontant = largeur === 2 ? 1 : 2;
    const colonneSolde = grid
      .map((r) => (r || [])[indexMontant])
      .filter((v) => !blank(v))
      .map((v) => montantExact(v));
    const numerique = colonneSolde.length > 0 && colonneSolde.every((n) => n !== null);

    if (largeur <= 3 && numerique) {
      // Une seule colonne de montants : le signe décide du côté, comme dans
      // `balanceImport`. Même lecture des deux côtés, même résultat.
      mapping = { ...EMPTY_MAPPING, code: 0, label: largeur === 2 ? -1 : 1, creditN: indexMontant, soldeN: indexMontant };
      layout = "solde";
      warnings.push(
        largeur === 2
          ? "Aucun en-tête lisible : deux colonnes lues comme « Compte · Solde signé » — "
            + "le signe décide du côté (positif au débit, négatif au crédit). Vérifiez les soldes affichés."
          : "Aucun en-tête lisible : trois colonnes lues comme « Compte · Libellé · Solde signé » — "
            + "le signe décide du côté (positif au débit, négatif au crédit). Vérifiez les soldes affichés.",
      );
    } else if (largeur < 4) {
      repliTropEtroit = true;
    } else {
      // Repli historique : « Compte · Libellé · SD N · SC N · SD N-1 · SC N-1 ».
      mapping = { ...EMPTY_MAPPING, code: 0, label: 1, debitN: 2, creditN: 3, debitN1: 4, creditN1: 5 };
      warnings.push(
        "Aucun en-tête lisible : disposition supposée « Compte · Libellé · Solde débiteur N · Solde créditeur N · Solde débiteur N-1 · Solde créditeur N-1 ». "
        + "Vérifiez les soldes affichés avant de produire la liasse.",
      );
      if (largeur > 6) {
        warnings.push(`${largeur - 6} colonne(s) au-delà de la 6e ignorée(s) : elles ne sont pas lues et ne sont pas comptées.`);
      }
    }
  }

  const n: Balance6Row[] = [];
  const n1: Balance6Row[] = [];
  const subtotals: Balance6Subtotal[] = [];
  const amountColumns = [...new Set([mapping.debitN, mapping.creditN, mapping.debitN1, mapping.creditN1, mapping.soldeN, mapping.soldeN1])]
    .filter((i) => i >= 0);

  const pick = (row: string[], index: number): unknown => {
    if (index < 0 || index >= row.length || blank(row[index])) return null;
    return row[index];
  };

  // 2) Lire les lignes.
  for (let r = headerRow === null ? 0 : headerRow + 1; r < grid.length; r++) {
    const row = grid[r] || [];
    if (row.every((c) => blank(c))) continue;

    const rawCode = String(pick(row, mapping.code) ?? "").trim();
    const label = String(pick(row, mapping.label) ?? "").trim();
    if (!rawCode && !label) continue;

    if (isTotalLabel(label) || isTotalLabel(rawCode)) {
      subtotals.push({
        label: label || rawCode,
        debit: parseAmount(pick(row, mapping.debitN)).value,
        credit: parseAmount(pick(row, mapping.creditN)).value,
      });
      continue;
    }

    // Un code comptable commence par un chiffre ; sinon la ligne est écartée avec son motif.
    if (!/^\d/.test(rawCode)) {
      rejected.push({
        row: r + 1,
        reason: rawCode ? `code « ${rawCode} » non comptable` : "code de compte manquant",
        values: row.slice(0, 8).map((c) => String(c ?? "")),
      });
      continue;
    }

    if (!amountColumns.some((i) => !blank(row[i]))) {
      rejected.push({ row: r + 1, reason: "aucun montant sur la ligne", values: row.slice(0, 8).map((c) => String(c ?? "")) });
      continue;
    }

    const side = (index: number): number => (index < 0 ? 0 : Math.abs(parseAmount(pick(row, index)).value));

    let debitN: number;
    let creditN: number;
    let debitN1: number;
    let creditN1: number;

    if (layout === "solde" && mapping.soldeN >= 0 && mapping.creditN === mapping.soldeN) {
      // Colonne de solde signée : le signe décide du côté.
      const sN = parseAmount(pick(row, mapping.soldeN)).value;
      const sN1 = mapping.soldeN1 >= 0 ? parseAmount(pick(row, mapping.soldeN1)).value : 0;
      debitN = sN > 0 ? sN : 0; creditN = sN < 0 ? -sN : 0;
      debitN1 = sN1 > 0 ? sN1 : 0; creditN1 = sN1 < 0 ? -sN1 : 0;
    } else {
      debitN = side(mapping.debitN);
      creditN = side(mapping.creditN);
      debitN1 = side(mapping.debitN1);
      creditN1 = side(mapping.creditN1);
    }

    n.push({ code: rawCode, label: label || rawCode, debit: debitN, credit: creditN });
    n1.push({ code: rawCode, label: label || rawCode, debit: debitN1, credit: creditN1 });
  }

  const totals = {
    debitN: n.reduce((s, x) => s + x.debit, 0),
    creditN: n.reduce((s, x) => s + x.credit, 0),
    debitN1: n1.reduce((s, x) => s + x.debit, 0),
    creditN1: n1.reduce((s, x) => s + x.credit, 0),
    ecartN: 0,
    ecartN1: 0,
  };
  totals.ecartN = totals.debitN - totals.creditN;
  totals.ecartN1 = totals.debitN1 - totals.creditN1;

  // 3) Refuser explicitement plutôt que renvoyer une balance vide.
  if (n.length === 0) {
    errors.push(
      grid.length === 0
        ? "Fichier vide : aucune ligne à lire."
        : "Aucun compte lu dans cette balance. Vérifiez qu'une colonne contient les numéros de compte et qu'une autre contient des montants.",
    );
    if (repliTropEtroit) {
      errors.push(
        "Aucun en-tête et moins de quatre colonnes : une balance attend au minimum « Compte · Libellé · Débit · Crédit » "
        + "(ou trois colonnes dont un solde signé). Fichier refusé plutôt que deviné.",
      );
    }
  }
  if (n.length > 0 && Math.abs(totals.ecartN) >= 1) {
    warnings.push(`Balance N déséquilibrée : débit ${totals.debitN.toLocaleString("fr-FR")} ≠ crédit ${totals.creditN.toLocaleString("fr-FR")} (écart ${totals.ecartN.toLocaleString("fr-FR")}).`);
  }
  if (rejected.length > 0) {
    warnings.push(`${rejected.length} ligne(s) écartée(s) : elles ne sont pas comptées dans la balance (détail ci-dessous).`);
  }
  if (n.length > 0) {
    const withPrev = n1.filter((x) => x.debit !== 0 || x.credit !== 0).length;
    signals.push(`${n.length} compte(s) lu(s), ${withPrev} avec un solde N-1.`);
  }

  return {
    ok: errors.length === 0,
    n, n1, subtotals, headerRow, mapping, layout,
    signals, warnings, errors, totals, rejected,
  };
}
