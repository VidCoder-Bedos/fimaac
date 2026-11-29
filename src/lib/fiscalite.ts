// ============================================================================
// FIMAAC — Source de vérité UNIQUE des calculs fiscaux (TVA, IS)
//
// Constat d'audit (E.3) : trois implémentations coexistaient et donnaient
// trois réponses différentes pour le même dossier —
//   1. la page Fiscalité (lib/tax.ts) : IS = 0, base TVA = TVA collectée ;
//   2. le moteur factorisé (lib/engine/fiscalite.ts) : IS = minimum de
//      perception, mais jamais affiché ;
//   3. la grille TVA (lib/actions.ts :: tvaGrid) : base HT reconstituée.
// Un cabinet qui s'appuie sur l'écran sous-estimait l'impôt de 201 900 FCFA
// sur le seul dossier de démonstration.
//
// Ce module ne dépend ni de React, ni du store, ni d'un moteur particulier :
// il ne manipule que des nombres. Les quatre appelants s'y raccordent.
// ============================================================================

export interface Mouvement {
  debit: number;
  credit: number;
}

/** Grandeurs comptables dont dérivent tous les impôts. */
export interface FiscalBase {
  /** Chiffre d'affaires HT (comptes 70x, solde créditeur). */
  chiffreAffaires: number;
  /** Total des produits (classe 7). */
  produits: number;
  /** Total des charges (classe 6). */
  charges: number;
  /** Résultat comptable = produits − charges. */
  resultatComptable: number;
  /** TVA facturée (443x), solde créditeur. */
  tvaCollectee: number;
  /** TVA déductible (445x), solde débiteur, immobilisations incluses. */
  tvaDeductible: number;
  /** Part immobilisations de la TVA déductible (4451) — ventilation informative. */
  tvaDeductibleImmo: number;
  /**
   * P36 — Acomptes d'IS versés, lus au compte 441 (solde débiteur).
   * C'est une donnée comptable : l'argent est déjà sorti, la déclaration doit
   * le savoir sous peine d'annoncer un impôt à payer qui l'est déjà.
   */
  acomptesImpot: number;
}

/**
 * Extrait les grandeurs fiscales d'un ensemble de mouvements de comptes.
 * `moves` est le format retourné par `movementsByAccount` (écritures validées).
 */
/** Base fiscale nulle — outil de calcul quand seule une grandeur compte. */
export const EMPTY_FISCAL_BASE: FiscalBase = {
  chiffreAffaires: 0,
  produits: 0,
  charges: 0,
  resultatComptable: 0,
  tvaCollectee: 0,
  tvaDeductible: 0,
  tvaDeductibleImmo: 0,
  acomptesImpot: 0,
};

export function fiscalBaseFromMoves(moves: Map<string, Mouvement>): FiscalBase {
  let chiffreAffaires = 0;
  let produits = 0;
  let charges = 0;
  let tvaCollectee = 0;
  let tvaDeductible = 0;
  let tvaDeductibleImmo = 0;
  let acomptesImpot = 0;

  for (const [code, m] of moves) {
    // P36 — acomptes d'IS : 441 débité = impôt déjà versé ; 441 crédité = dette.
    if (code.startsWith("441")) acomptesImpot += m.debit - m.credit;
    if (code.startsWith("70")) chiffreAffaires += m.credit - m.debit;
    if (code.startsWith("7")) produits += m.credit - m.debit;
    if (code.startsWith("6")) charges += m.debit - m.credit;
    // P12 — classe 8 (opérations hors activités ordinaires) : elle appartient au
    // résultat net et donc au résultat fiscal. L'ignorer faisait diverger la base
    // de l'IS du résultat affiché par la liasse (écart réel de 108 000 FCFA sur
    // le dossier de démonstration). Le sens du solde décide : produit ou charge.
    if (code.startsWith("8")) {
      const net = m.credit - m.debit;
      if (net >= 0) produits += net; else charges += -net;
    }
    if (code.startsWith("443")) tvaCollectee += m.credit - m.debit;
    if (code.startsWith("445")) {
      const deductible = m.debit - m.credit;
      tvaDeductible += deductible;
      if (code.startsWith("4451")) tvaDeductibleImmo += deductible;
    }
  }

  return {
    chiffreAffaires,
    produits,
    charges,
    resultatComptable: produits - charges,
    tvaCollectee,
    tvaDeductible,
    tvaDeductibleImmo,
    acomptesImpot,
  };
}

/** Arrondi « ROUNDDOWN » de tableur : tronque vers zéro au multiple 10^digits. */
export function roundDown(value: number, digits: number): number {
  if (digits >= 0) {
    const f = Math.pow(10, digits);
    return Math.trunc(value * f) / f;
  }
  const f = Math.pow(10, -digits);
  return Math.trunc(value / f) * f;
}

// ---------------------------------------------------------------------------
// TVA
// ---------------------------------------------------------------------------

export interface TvaParams {
  /** Taux normal en %. */
  rate: number;
  /** Crédit de TVA reporté de la période précédente (jamais négatif). */
  creditAnterieur?: number;
}

export interface TvaComputation {
  /** Base HT comptable (comptes 70x) — la seule base à afficher. */
  baseHT: number;
  /** Base HT reconstituée depuis la TVA collectée, si les 70x font défaut. */
  baseHTDeduite: number;
  collectee: number;
  deductible: number;
  deductibleImmo: number;
  creditAnterieur: number;
  /** Collectée − déductible − crédit antérieur (peut être négatif). */
  net: number;
  /** Montant à reverser (0 si crédit). */
  aPayer: number;
  /** Crédit de TVA à reporter sur la période suivante. */
  creditReporte: number;
}

/**
 * TVA du mois : collectée (443) − déductible (445) − crédit reporté.
 * Le crédit n'est jamais perdu : il devient `creditReporte` et non un montant
 * négatif présenté comme « à payer ».
 */
export function computeTvaFiscal(base: FiscalBase, params: TvaParams): TvaComputation {
  const rate = params.rate;
  const creditAnterieur = Math.max(0, params.creditAnterieur ?? 0);
  const baseHTDeduite = rate > 0 ? Math.round((base.tvaCollectee / rate) * 100) : 0;
  const net = Math.round(base.tvaCollectee - base.tvaDeductible - creditAnterieur);

  return {
    baseHT: base.chiffreAffaires || baseHTDeduite,
    baseHTDeduite,
    collectee: base.tvaCollectee,
    deductible: base.tvaDeductible,
    deductibleImmo: base.tvaDeductibleImmo,
    creditAnterieur,
    net,
    aPayer: Math.max(0, net),
    creditReporte: Math.max(0, -net),
  };
}

// ---------------------------------------------------------------------------
// Impôt sur les sociétés (IS)
// ---------------------------------------------------------------------------

export interface IsParams {
  /** Taux de l'IS en %. */
  taux: number;
  /** Seuil de CA sous lequel s'applique le minimum forfaitaire. */
  seuilCA: number;
  /** Minimum forfaitaire (dossiers sous le seuil). */
  minimumForfaitaire: number;
  /** Taux du minimum de perception appliqué au CA (%). */
  tauxMinimumCA: number;
}

/**
 * Paramètres par défaut. Tous hérités du moteur factorisé existant, tous
 * marqués non vérifiés : ils doivent être validés humainement dans le
 * Regulatory Engine avant toute production. Aucune valeur n'est inventée ici.
 */
export const IS_PARAMS_DEFAUT: IsParams = {
  taux: 27,
  seuilCA: 2_000_000,
  minimumForfaitaire: 20_000,
  tauxMinimumCA: 1,
};

/** Retraitement fiscal du résultat comptable. */
export interface FiscalAdjustments {
  reintegrations: number;
  deductions: number;
}

export const EMPTY_ADJUSTMENTS: FiscalAdjustments = { reintegrations: 0, deductions: 0 };

/**
 * Applique les réintégrations et déductions au résultat comptable.
 * Une réintégration est une charge comptabilisée mais non déductible ; une
 * déduction est un produit imposable comptablement mais non imposable.
 * Les deux sont ramenées à des montants positifs : un signe négatif saisi par
 * erreur ne doit pas inverser silencieusement le retraitement.
 */
export function applyFiscalAdjustments(
  resultatComptable: number,
  adjustments: FiscalAdjustments = EMPTY_ADJUSTMENTS,
): { resultatComptable: number; reintegrations: number; deductions: number; resultatFiscal: number } {
  const reintegrations = Math.max(0, Math.round(adjustments.reintegrations || 0));
  const deductions = Math.max(0, Math.round(adjustments.deductions || 0));
  return {
    resultatComptable,
    reintegrations,
    deductions,
    // Le franc est l'unité : un résultat fiscal ne se transporte pas avec des
    // centimes, mais l'arrondi est explicite et non un effet de bord de l'UI.
    resultatFiscal: Math.round(resultatComptable + reintegrations - deductions),
  };
}

/** Somme des lignes d'un même type, pour un exercice donné. */
export function totalAdjustments(
  list: { type: "reintegration" | "deduction"; amount: number; exercise?: string }[],
  type: "reintegration" | "deduction",
  exercise?: string,
): number {
  return list
    .filter((a) => a.type === type && (exercise === undefined || a.exercise === exercise))
    .reduce((sum, a) => sum + Math.max(0, Math.round(a.amount || 0)), 0);
}

/**
 * P45 — retraitements d'un exercice, prêts pour `computeIsFiscal`.
 * Une seule lecture de la collection : la déclaration IS et la liasse doivent
 * retenir exactement les mêmes réintégrations et déductions.
 */
export function adjustmentsForExercise(
  list: { type: "reintegration" | "deduction"; amount: number; exercise?: string }[],
  exercise: string,
): FiscalAdjustments {
  return {
    reintegrations: totalAdjustments(list, "reintegration", exercise),
    deductions: totalAdjustments(list, "deduction", exercise),
  };
}

export interface IsComputation {
  resultatComptable: number;
  /** Retraitements appliqués au résultat comptable. */
  reintegrations: number;
  deductions: number;
  /** Résultat fiscal avant arrondi (comptable + réintégrations − déductions). */
  resultatFiscalAvantArrondi: number;
  /** Résultat fiscal, arrondi au millier inférieur (base imposable). */
  resultatFiscalArrondi: number;
  /** IS au taux normal, sur résultat positif seulement. */
  impotCalcule: number;
  /** Minimum de perception assis sur le chiffre d'affaires. */
  minimumPerception: number;
  /** IS dû = max(IS calculé, minimum de perception). */
  impotDu: number;
  /** Acomptes d'IS déjà versés (compte 441), plafonnés à zéro. */
  acomptes: number;
  /** Crédit d'impôt venu de l'exercice précédent. */
  creditAnterieur: number;
  /** P46 — déficits fiscaux encore reportables à l'ouverture de l'exercice. */
  deficitsReportables: number;
  /** P46 — part du déficit effectivement imputée sur ce résultat. */
  deficitImpute: number;
  /** P46 — déficit qui reste à reporter après imputation. */
  deficitRestant: number;
  /** Reste à payer : IS dû − acomptes − crédit antérieur (jamais négatif). */
  resteAPayer: number;
  /** Crédit d'impôt reportable sur l'exercice suivant (jamais négatif). */
  creditReporte: number;
}

/** Options facultatives de la liquidation IS. */
export interface IsOptions {
  /** Crédit d'impôt reporté de l'exercice précédent. */
  creditAnterieur?: number;
  /**
   * P46 — déficits fiscaux reportables ouverts sur l'exercice.
   * Un déficit ne s'impute que sur un bénéfice, et jamais au-delà : le surplus
   * reste reportable, il n'est pas perdu.
   */
  deficitsReportables?: number;
}

/** Déclaration minimale dont le report déficitaire a besoin. */
export interface DeclarationFiscale {
  taxCode?: string;
  periodLabel: string;
  /** P46 — résultat fiscal **signé** (négatif = déficit). */
  resultatFiscal?: number;
  /** Repli pour les déclarations antérieures à la P46 (base jamais négative). */
  base?: number;
}

/**
 * P63 — durée de report d'un déficit fiscal, en années.
 *
 * Valeur **de travail, non vérifiée** : la règle appartient au CGI / à l'OTR.
 * Elle est paramétrable partout où la fonction est appelée, et les messages du
 * produit l'annoncent comme à confirmer.
 */
export const REPORT_DEFICIT_ANNEES_DEFAUT = 5;

/** Un déficit né une année, suivi jusqu'à son épuisement ou son expiration. */
export interface DeficitReportable {
  /** Exercice de naissance du déficit. */
  annee: number;
  /** Déficit né cet exercice-là (positif). */
  montant: number;
  /** Ce qu'il en reste après imputation des bénéfices postérieurs. */
  restant: number;
  /** Dernière année où il peut s'imputer (naissance + limite). */
  derniereAnnee: number;
  /** Vrai si sa fenêtre d'imputation est close avant l'exercice analysé. */
  expire: boolean;
}

export interface AnalyseDeficits {
  /** Exercice analysé (AAAA), `null` si l'entrée est illisible. */
  exercice: number | null;
  /** Limite appliquée, `null` = aucune expiration (comportement historique). */
  limiteAnnees: number | null;
  /** Déficits encore imputables : c'est le montant à passer à la liquidation. */
  total: number;
  /** Déficits devenus inutilisables, cumulés. */
  expire: number;
  /** Détail par année de naissance, du plus ancien au plus récent. */
  detail: DeficitReportable[];
}

/**
 * P46 / P63 — déficits fiscaux encore reportables à l'ouverture d'un exercice.
 *
 * Le chaînage se recalcule **ici** plutôt que de faire confiance à un champ
 * stocké : un déficit s'ajoute l'année où il naît et se consomme par les
 * bénéfices suivants — **dans sa fenêtre de report seulement**. Un déficit
 * expiré ne réduit plus rien : il est compté à part, pour être dit.
 */
export function analyserDeficitsReportables(
  list: DeclarationFiscale[],
  exercise: string,
  options: { limiteAnnees?: number | null } = {},
): AnalyseDeficits {
  const target = Number.parseInt(exercise, 10);
  const limite =
    options.limiteAnnees === undefined
      ? REPORT_DEFICIT_ANNEES_DEFAUT
      : options.limiteAnnees === null
        ? null
        : Math.max(0, Math.round(options.limiteAnnees));
  if (!Number.isFinite(target)) {
    return { exercice: null, limiteAnnees: limite, total: 0, expire: 0, detail: [] };
  }

  // Résultat par exercice : deux déclarations d'une même année se compensent
  // d'abord, sinon l'ordre du tableau déciderait du montant reportable.
  const parAnnee = new Map<number, number>();
  for (const d of list) {
    const year = Number.parseInt(/Exercice\s*(\d{4})/.exec(d.periodLabel)?.[1] ?? "", 10);
    if (!Number.isFinite(year) || year >= target) continue;
    const resultat = Number(d.resultatFiscal ?? d.base ?? 0) || 0;
    parAnnee.set(year, (parAnnee.get(year) ?? 0) + resultat);
  }

  const lots: DeficitReportable[] = [];
  let expire = 0;
  const cloturer = (lot: DeficitReportable) => {
    if (lot.restant <= 0 || lot.expire) return;
    lot.expire = true;
    expire += lot.restant;
    lot.restant = 0;
  };

  for (const annee of [...parAnnee.keys()].sort((a, b) => a - b)) {
    // 1. Ce qui n'est plus imputable cesse de l'être AVANT le bénéfice de l'année.
    if (limite !== null) {
      for (const lot of lots) if (annee > lot.derniereAnnee) cloturer(lot);
    }
    const resultat = parAnnee.get(annee)!;
    if (resultat < 0) {
      lots.push({
        annee,
        montant: -resultat,
        restant: -resultat,
        derniereAnnee: annee + (limite ?? 0),
        expire: false,
      });
      continue;
    }
    // 2. Bénéfice : il consomme le plus ancien d'abord, jamais un lot expiré.
    let reste = resultat;
    for (const lot of lots) {
      if (reste <= 0) break;
      if (lot.restant <= 0) continue;
      const pris = Math.min(lot.restant, reste);
      lot.restant -= pris;
      reste -= pris;
    }
  }

  // 3. Au niveau de l'exercice analysé, la fenêtre est refermée pour de bon.
  if (limite !== null) {
    for (const lot of lots) if (target > lot.derniereAnnee) cloturer(lot);
  }

  const total = lots.reduce((s, l) => s + l.restant, 0);
  return {
    exercice: target,
    limiteAnnees: limite,
    total: Math.round(total),
    expire: Math.round(expire),
    detail: lots.map((l) => ({ ...l, montant: Math.round(l.montant), restant: Math.round(l.restant) })),
  };
}

/** Total reportable : la même analyse, réduite au seul montant imputable. */
export function deficitsReportablesAt(
  list: DeclarationFiscale[],
  exercise: string,
  options: { limiteAnnees?: number | null } = {},
): number {
  return analyserDeficitsReportables(list, exercise, options).total;
}

/**
 * Liquidation de l'IS : `max(IS sur résultat, minimum de perception assis
 * sur le CA)`. Le minimum de perception s'applique même en cas de perte —
 * c'est précisément ce que la page Fiscalité ignorait (IS = 0).
 */
export function computeIsFiscal(
  resultatFiscal: number,
  base: FiscalBase,
  params: IsParams = IS_PARAMS_DEFAUT,
  adjustments: FiscalAdjustments = EMPTY_ADJUSTMENTS,
  options: IsOptions = {},
): IsComputation {
  // P10 : le résultat transmis est le résultat COMPTABLE ; les réintégrations et
  // déductions sont appliquées ici, une seule fois, pour que tous les écrans
  // (page Fiscalité, liasse, déclaration) partent du même montant.
  const adjusted = applyFiscalAdjustments(resultatFiscal, adjustments);
  // P46 — le déficit reportable réduit la base, jamais en dessous de zéro, et
  // seulement à hauteur du bénéfice : le solde reste reportable.
  const deficitsReportables = Math.max(0, Math.round(options.deficitsReportables || 0));
  const deficitImpute = adjusted.resultatFiscal > 0 ? Math.min(deficitsReportables, adjusted.resultatFiscal) : 0;
  const deficitRestant = Math.max(0, deficitsReportables - deficitImpute);
  const resultatFiscalApresDeficit = adjusted.resultatFiscal - deficitImpute;
  const resultatFiscalArrondi = roundDown(resultatFiscalApresDeficit, -3);
  const chiffreAffaires = base.chiffreAffaires;

  const minimumPerception = roundDown(
    chiffreAffaires <= params.seuilCA ? params.minimumForfaitaire : (chiffreAffaires * params.tauxMinimumCA) / 100,
    -1,
  );
  const impotCalcule =
    resultatFiscalArrondi > 0 ? roundDown((resultatFiscalArrondi * params.taux) / 100, -1) : 0;

  const impotDu = Math.max(minimumPerception, impotCalcule);
  // P36 — ce qui est dû, ce qui est déjà payé, ce qui reste, ce qui se reporte.
  // Aucun de ces quatre montants n'est déduit d'un autre écran : ils viennent
  // de la même liquidation.
  const acomptes = Math.max(0, Math.round(base.acomptesImpot || 0));
  const creditAnterieur = Math.max(0, Math.round(options.creditAnterieur || 0));
  const disponible = acomptes + creditAnterieur;

  return {
    resultatComptable: base.resultatComptable,
    reintegrations: adjusted.reintegrations,
    deductions: adjusted.deductions,
    resultatFiscalAvantArrondi: resultatFiscalApresDeficit,
    resultatFiscalArrondi,
    impotCalcule,
    minimumPerception,
    impotDu,
    acomptes,
    creditAnterieur,
    deficitsReportables,
    deficitImpute,
    deficitRestant,
    resteAPayer: Math.max(0, impotDu - disponible),
    creditReporte: Math.max(0, disponible - impotDu),
  };
}

/** Montant en toutes lettres pour les mentions légales (FCFA). */
export function fcfaEntier(value: number): number {
  return Math.round(value);
}
