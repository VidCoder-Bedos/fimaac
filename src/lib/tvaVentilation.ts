// ============================================================================
// FIMAAC — Ventilation de la TVA par taux
//
// Le moteur fiscal ne connaissait qu'un taux. Une déclaration réelle en compte
// trois familles : 18 % (normal), 9 % (taux réduit) et les opérations exonérées
// (exportations, produits de santé, presse…). Sans ventilation, une entreprise
// mixte déclare un faux net et son crédit de TVA devient inexploitable.
//
// Principe : on ne DEVINE pas un taux. On le lit, par ordre de priorité :
//   1. le code taxe porté par la ligne d'écriture (`TVA18`, `TVA9`, `EXO`…) ;
//   2. à défaut, le taux effectif de l'écriture (TVA comptabilisée / base HT),
//      rattaché au taux paramétré le plus proche — l'écart est alors affiché ;
//   3. à défaut de TVA comptabilisée et de code, l'opération est traitée comme
//      exonérée et signalée : c'est un fait comptable, pas une hypothèse.
// ============================================================================
import type { Account, JournalEntry } from "./types";
import {
  achatsEtrangersSansAutoliquidation,
  autoliquidationSummary,
  type AchatEtranger,
  type AutoliquidationSummary,
} from "./autoliquidation";

export interface VatVentilationParams {
  /** Taux paramétrés, en %. Par défaut 18 et 9 (taux togolais), plus 0. */
  rates?: number[];
  /** Tolérance d'écart entre taux effectif et taux paramétré, en points. */
  tolerance?: number;
  /** Code taxe -> taux, pour les codes explicites. */
  codes?: Record<string, number>;
  /** P38 — fiches de tiers, pour lire le pays d'un fournisseur. */
  tiers?: { id: string; name: string; country?: string | null }[];
  /** P40 — pays du dossier : il décide de ce qui est « national ». */
  paysDossier?: string;
}

export interface VatBand {
  /** Taux en %. */
  rate: number;
  label: string;
  /** Base HT nette (crédits − débits des comptes 70x). */
  base: number;
  /** TVA comptabilisée sur les écritures rattachées à ce taux. */
  vat: number;
  /** TVA théorique au taux paramétré. */
  vatTheorique: number;
  /** Écart TVA comptabilisée − théorique. */
  ecart: number;
  entries: number;
  /** Écritures dont le taux a été déduit du rapport TVA/base (non codé). */
  inferred: number;
}

export interface VatControl {
  id: string;
  label: string;
  level: "ok" | "warning" | "blocking";
  detail: string;
  entries?: string[];
}

export interface VatVentilation {
  bands: VatBand[];
  totals: {
    base: number;
    collectee: number;
    theorique: number;
    ecart: number;
    deductible: number;
    deductibleImmo: number;
    /** TVA autoliquidée portée en 4456 : due et déduite, donc neutre sur le net. */
    autoliquidee: number;
    net: number;
  };
  /** P35 — achats intracommunautaires déclarés (voir lib/autoliquidation). */
  autoliquidation: AutoliquidationSummary;
  /** P38 — achats de fournisseurs étrangers restés sans autoliquidation. */
  achatsEtrangers: AchatEtranger[];
  controls: VatControl[];
  blockingCount: number;
  warningCount: number;
}

/** Codes explicites reconnus. Volontairement strict : un code inconnu est signalé. */
export const DEFAULT_VAT_CODES: Record<string, number> = {
  TVA18: 18, TVA_18: 18, TVAN: 18, TVA_NORMAL: 18, "18": 18,
  TVA9: 9, TVA_9: 9, TVAR: 9, TVA_REDUIT: 9, "9": 9,
  EXO: 0, EXONERE: 0, EXONÉRÉ: 0, TVA0: 0, TVA_0: 0, HORS_CHAMP: 0, EXPORT: 0,
};

const round2 = (n: number) => Math.round(n * 100) / 100;

const isRevenue = (code: string) => code.startsWith("70");
const isVatCollected = (code: string) => code.startsWith("443");
const isVatDeductible = (code: string) => code.startsWith("445");
const isVatImmo = (code: string) => code.startsWith("4451");

/** Taux porté par un code taxe, ou null si le code n'est pas reconnu. */
export function rateFromTaxCode(code: string | null | undefined, codes: Record<string, number> = DEFAULT_VAT_CODES): number | null {
  if (!code) return null;
  const key = String(code).trim().toUpperCase();
  if (key in codes) return codes[key];
  const numeric = Number(key.replace(",", "."));
  if (Number.isFinite(numeric) && numeric >= 0 && numeric <= 30) return numeric;
  return null;
}

/** Rattache un taux effectif au taux paramétré le plus proche (dans la tolérance). */
export function snapRate(effective: number, rates: number[], tolerance: number): { rate: number; ecart: number } | null {
  let best: { rate: number; ecart: number } | null = null;
  for (const r of rates) {
    const ecart = Math.round(Math.abs(effective - r) * 1e6) / 1e6;
    if (ecart <= tolerance && (!best || ecart < best.ecart)) best = { rate: r, ecart };
  }
  return best;
}

const rateLabel = (rate: number) =>
  rate === 0 ? "Exonéré (0 %)" : `Taux ${rate} %`;

/**
 * Répartit ce qui n'a pas de code sur les tranches déjà identifiées.
 *
 * Une base sans code se répartit au prorata des bases codées ; une TVA sans code
 * au prorata des TVA codées — à défaut, au prorata de la TVA théorique de chaque
 * tranche, puis des bases. Les centimes d'arrondi vont à la dernière tranche,
 * pour que la somme des tranches vaille **exactement** le total de la facture.
 */
function splitUncoded(
  perRate: Map<number, { base: number; vat: number }>,
  codedRates: number[],
  baseSansCode: number,
  vatSansCode: number,
): Map<number, { base: number; vat: number }> {
  const out = new Map<number, { base: number; vat: number }>(
    codedRates.map((r) => [r, { base: perRate.get(r)!.base, vat: perRate.get(r)!.vat }]),
  );
  const distribute = (total: number, weights: number[], field: "base" | "vat") => {
    if (Math.abs(total) < 0.005) return;
    const sum = weights.reduce((s, w) => s + Math.abs(w), 0);
    if (sum <= 0) return;
    let done = 0;
    codedRates.forEach((r, i) => {
      const cell = out.get(r)!;
      const isLast = i === codedRates.length - 1;
      const part = isLast ? round2(total - done) : round2((total * Math.abs(weights[i])) / sum);
      done = round2(done + part);
      cell[field] = round2(cell[field] + part);
    });
  };
  distribute(baseSansCode, codedRates.map((r) => perRate.get(r)!.base), "base");
  const vatWeights = codedRates.map((r) => perRate.get(r)!.vat);
  const vatSum = vatWeights.reduce((s, w) => s + Math.abs(w), 0);
  const weights = vatSum > 0 ? vatWeights : codedRates.map((r) => (perRate.get(r)!.base * r) / 100);
  distribute(vatSansCode, weights, "vat");
  return out;
}

/**
 * Ventile la TVA collectée d'un dossier par taux.
 * Périmètre : écritures **validées** uniquement (un brouillon ne se déclare pas).
 */
export function ventilateVat(
  entries: JournalEntry[],
  _accounts: Account[],
  params: VatVentilationParams = {},
): VatVentilation {
  const rates = [...new Set([...(params.rates ?? [18, 9]), 0])].sort((a, b) => b - a);
  const tolerance = params.tolerance ?? 0.5;
  const codes = params.codes ?? DEFAULT_VAT_CODES;

  const bands = new Map<number, VatBand>(
    rates.map((rate) => [rate, { rate, label: rateLabel(rate), base: 0, vat: 0, vatTheorique: 0, ecart: 0, entries: 0, inferred: 0 }]),
  );

  let deductible = 0;
  let deductibleImmo = 0;
  const unknownCodes = new Set<string>();
  const offGrid: string[] = [];
  const withoutVat: string[] = [];
  const mixedRate: string[] = [];
  /** Factures éclatées dont une part (base ou TVA) a dû être déduite. */
  const splitInferred: string[] = [];

  // P35 — périmètre identique à celui de la ventilation : les écritures validées.
  const autoliquidation = autoliquidationSummary(entries.filter((e) => e.status === "validated"));
  // P38 — même périmètre : ce que le pays du fournisseur permet de questionner.
  const achatsEtrangers = params.tiers?.length
    ? achatsEtrangersSansAutoliquidation(entries.filter((e) => e.status === "validated"), params.tiers, params.paysDossier)
    : [];

  for (const entry of entries) {
    if (entry.status !== "validated") continue;

    // Base, TVA et **taux porté par chaque ligne**, lus sur les comptes et sur
    // les codes taxe — jamais sur un montant saisi.
    let base = 0;
    let vat = 0;
    // P34 — ventilation à la ligne : ce que chaque taux porte réellement.
    const perRate = new Map<number, { base: number; vat: number }>();
    let baseSansCode = 0;
    let vatSansCode = 0;
    const rateOfLine = (taxCode: string | null | undefined): number | null => {
      if (!taxCode) return null;
      const code = String(taxCode).trim().toUpperCase();
      const resolved = rateFromTaxCode(code, codes);
      if (resolved === null) {
        unknownCodes.add(code);
        return null;
      }
      return resolved;
    };
    const bump = (rate: number, field: "base" | "vat", amount: number) => {
      const cell = perRate.get(rate) ?? { base: 0, vat: 0 };
      cell[field] += amount;
      perRate.set(rate, cell);
    };

    for (const l of entry.lines) {
      const account = l.accountId;
      const rev = (l.credit || 0) - (l.debit || 0);
      if (isRevenue(account)) {
        base += rev;
        const r = rateOfLine(l.taxCode);
        if (r === null) baseSansCode += rev;
        else bump(r, "base", rev);
      }
      if (isVatCollected(account)) {
        vat += rev;
        const r = rateOfLine(l.taxCode);
        if (r === null) vatSansCode += rev;
        else bump(r, "vat", rev);
      }
      if (isVatDeductible(account)) {
        const amount = (l.debit || 0) - (l.credit || 0);
        deductible += amount;
        if (isVatImmo(account)) deductibleImmo += amount;
      }
    }

    if (base <= 0) continue;

    /** Tranche d'un taux, créée à la demande (un taux hors grille reste mesuré). */
    const bandOf = (rate: number) => {
      let band = bands.get(rate);
      if (!band) {
        band = { rate, label: rateLabel(rate), base: 0, vat: 0, vatTheorique: 0, ecart: 0, entries: 0, inferred: 0 };
        bands.set(rate, band);
      }
      return band;
    };

    const codedRates = [...perRate.keys()].sort((a, b) => b - a);

    // ── Cas 1 : la facture porte plusieurs taux ────────────────────────────
    // Elle est **éclatée** au lieu d'être rangée dans une seule tranche : c'est
    // la seule façon qu'une base à 9 % ne soit pas déclarée à 18 %.
    if (codedRates.length >= 2) {
      mixedRate.push(entry.number);
      const parts = splitUncoded(perRate, codedRates, baseSansCode, vatSansCode);
      const deduced = Math.abs(baseSansCode) > 0.005 || Math.abs(vatSansCode) > 0.005;
      if (deduced) splitInferred.push(entry.number);
      for (const r of codedRates) {
        const part = parts.get(r)!;
        const band = bandOf(r);
        band.base = round2(band.base + part.base);
        band.vat = round2(band.vat + part.vat);
        band.entries += 1;
        if (deduced) band.inferred += 1;
      }
      continue;
    }

    // ── Cas 2 : un seul taux (ou aucun code) — comportement historique ─────
    // 1. code explicite ; 2. taux effectif ; 3. exonéré constaté.
    let rate: number | null = null;
    let inferred = false;
    if (codedRates.length === 1) {
      rate = codedRates[0];
    } else if (vat > 0) {
      const snapped = snapRate((vat / base) * 100, rates, tolerance);
      if (snapped) {
        rate = snapped.rate;
        inferred = true;
      } else {
        offGrid.push(`${entry.number} (${((vat / base) * 100).toFixed(2)} %)`);
        // On rattache malgré tout au taux le plus proche pour ne rien perdre.
        rate = rates.reduce((a, b) => (Math.abs((vat / base) * 100 - b) < Math.abs((vat / base) * 100 - a) ? b : a), rates[0]);
        inferred = true;
      }
    } else {
      // Base sans TVA et sans code : exonération constatée, jamais supposée.
      rate = 0;
      withoutVat.push(entry.number);
    }

    const band = bandOf(rate);
    band.base = round2(band.base + base);
    band.vat = round2(band.vat + vat);
    band.entries += 1;
    if (inferred) band.inferred += 1;
  }

  const list = [...bands.values()]
    .sort((a, b) => b.rate - a.rate)
    .map((b) => {
      const vatTheorique = round2((b.base * b.rate) / 100);
      return { ...b, vatTheorique, ecart: round2(b.vat - vatTheorique) };
    })
    .filter((b) => b.entries > 0);

  const totals = list.reduce(
    (acc, b) => ({
      base: round2(acc.base + b.base),
      collectee: round2(acc.collectee + b.vat),
      theorique: round2(acc.theorique + b.vatTheorique),
      ecart: round2(acc.ecart + b.ecart),
      deductible: round2(deductible),
      deductibleImmo: round2(deductibleImmo),
      autoliquidee: 0,
      net: 0,
    }),
    { base: 0, collectee: 0, theorique: 0, ecart: 0, deductible: round2(deductible), deductibleImmo: round2(deductibleImmo), autoliquidee: round2(autoliquidation.booked), net: 0 },
  );
  totals.net = round2(totals.collectee - totals.deductible);

  const brokenBands = list.filter((b) => b.rate > 0 && Math.abs(b.ecart) > 1);

  const controls: VatControl[] = [
    {
      id: "ventilation",
      label: "Ventilation par taux",
      level: "ok",
      detail: list.filter((b) => b.entries > 0).map((b) => `${b.rate} % : ${b.base.toFixed(0)} de base`).join(" · ") || "Aucune vente taxée sur le périmètre.",
    },
    {
      id: "theorique",
      label: "TVA comptabilisée = base × taux",
      level: brokenBands.length === 0 ? "ok" : "warning",
      detail: brokenBands.length === 0
        ? "Chaque tranche est cohérente au franc près."
        : brokenBands.map((b) => `${b.rate} % : écart ${b.ecart.toFixed(2)}`).join(" · "),
    },
    {
      id: "codes",
      label: "Codes taxe reconnus",
      level: unknownCodes.size === 0 ? "ok" : "warning",
      detail: unknownCodes.size === 0 ? "Tous les codes portés par les lignes sont reconnus." : `Codes inconnus ignorés : ${[...unknownCodes].join(", ")}.`,
    },
    {
      id: "inference",
      label: "Taux déduits faute de code",
      level: list.some((b) => b.inferred > 0) ? "warning" : "ok",
      detail: list.some((b) => b.inferred > 0)
        ? `${list.reduce((s, b) => s + b.inferred, 0)} écriture(s) sans code taxe : taux déduit du rapport TVA/base. Renseigner le code rend la ventilation opposable.`
        : "Toutes les écritures portent un code taxe explicite.",
    },
    {
      id: "horsGrille",
      label: "Taux hors grille paramétrée",
      level: offGrid.length === 0 ? "ok" : "warning",
      detail: offGrid.length === 0 ? "Aucun taux intermédiaire détecté." : `Taux non prévus : ${offGrid.slice(0, 5).join(", ")}.`,
    },
    {
      id: "sansTva",
      label: "Ventes sans TVA",
      level: withoutVat.length === 0 ? "ok" : "warning",
      detail: withoutVat.length === 0
        ? "Toute vente validée porte de la TVA."
        : `${withoutVat.length} écriture(s) sans TVA comptabilisée, traitées comme exonérées : ${withoutVat.slice(0, 5).join(", ")}${withoutVat.length > 5 ? "…" : ""}.`,
    },
    {
      id: "mixte",
      label: "Factures à plusieurs taux",
      level: splitInferred.length === 0 ? "ok" : "warning",
      detail: mixedRate.length === 0
        ? "Aucune facture ne mélange deux taux."
        : splitInferred.length === 0
          ? `${mixedRate.length} facture(s) à plusieurs taux, éclatée(s) à la ligne : ${mixedRate.slice(0, 5).join(", ")}${mixedRate.length > 5 ? "…" : ""}.`
          : `${splitInferred.length} facture(s) éclatée(s) avec une part déduite faute de code sur la ligne : ${splitInferred.slice(0, 5).join(", ")}${splitInferred.length > 5 ? "…" : ""}. Renseigner le code taxe de chaque ligne rend la répartition opposable.`,
    },
    {
      id: "autoliquidation",
      label: "Autoliquidation des achats intracommunautaires",
      level: autoliquidation.count === 0 ? "ok" : autoliquidation.missing > 0.5 ? "warning" : "ok",
      detail: autoliquidation.count === 0
        ? "Aucun achat ne déclare d'autoliquidation (aucune ligne ne porte de code AUTOLIQ)."
        : autoliquidation.missing > 0.5
          ? `${autoliquidation.count} achat(s) déclarent une autoliquidation pour ${autoliquidation.montant.toFixed(0)}, dont ${autoliquidation.missing.toFixed(0)} non comptabilisés : la TVA due (4456) et la TVA déductible (4452) doivent être passées du même montant — ${autoliquidation.incomplete.slice(0, 5).map((l) => l.number).join(", ")}.`
          : `${autoliquidation.count} achat(s) autoliquidé(s) pour ${autoliquidation.booked.toFixed(0)} : TVA due (4456) et déductible (4452) du même montant, net nul.`,
    },
    {
      id: "achatsEtrangers",
      label: "Achats de fournisseurs étrangers",
      level: achatsEtrangers.length === 0 ? "ok" : "warning",
      detail: !params.tiers?.length
        ? "Pays des tiers non fourni : contrôle non exécuté."
        : achatsEtrangers.length === 0
          ? "Aucun achat étranger ne reste sans autoliquidation déclarée."
          : `${achatsEtrangers.length} achat(s) de fournisseurs établis hors du pays pour ${new Intl.NumberFormat("fr-FR").format(achatsEtrangers.reduce((s, a) => s + a.base, 0))} sans autoliquidation déclarée : ${achatsEtrangers.slice(0, 5).map((a) => `${a.number} (${a.tiersNom}, ${a.paysNom})`).join(", ")}${achatsEtrangers.length > 5 ? "…" : ""}. Vérifier la TVA (autoliquidation ou importation) avant de déposer.`,
    },
    {
      id: "deductible",
      label: "TVA déductible et immobilisations",
      level: "ok",
      detail: `Déductible total ${deductible.toFixed(0)}, dont immobilisations ${deductibleImmo.toFixed(0)} (comptes 4451).`,
    },
  ];

  return {
    bands: list,
    totals,
    autoliquidation,
    achatsEtrangers,
    controls,
    blockingCount: controls.filter((c) => c.level === "blocking").length,
    warningCount: controls.filter((c) => c.level === "warning").length,
  };
}
