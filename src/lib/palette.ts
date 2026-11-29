/**
 * P37 — Palette séquentielle dédiée aux séries et aux compositions.
 *
 * Le produit colorait ses barres de composition avec des teintes choisies à
 * l'œil : `#34d399`, `#6ee7b7`, `#a78bfa`, `#c084fc`… Mesurées sur le fond des
 * cartes, elles tombent entre **1,9:1 et 2,6:1**, très loin des 3:1 exigés pour
 * un élément graphique porteur d'information (WCAG 1.4.11). Le garde-fou de la
 * PR #47 les avait **tolérées** par dérogation motivée, faute de mieux : une
 * dérogation n'est pas une palette.
 *
 * Ici, la couleur devient une donnée mesurable :
 * - deux **rampes ordonnées** (charges : indigo → magenta ; produits : vert
 *   profond → vert clair), du plus sombre au plus clair, pour que deux parts
 *   voisines d'une même barre ne se confondent pas ;
 * - chaque teinte est **vérifiée ≥ 3:1 sur blanc** (test `palette.test.ts`) ;
 * - au-delà de la rampe, on **recommence** la rampe plutôt que d'inventer une
 *   teinte pâle : la légende nomme les parts, la couleur ne fait que les
 *   séparer.
 */
import { contrastRatio, PALETTE } from "./contrast";

/** Seuil WCAG 1.4.11 pour un élément graphique porteur d'information. */
export const NON_TEXT_MIN = 3;
/** Seuil WCAG 1.4.3 pour du texte (les marques servent aussi de texte implicite). */
export const TEXT_MIN = 4.5;

export type Famille = "charges" | "produits";

/**
 * Charges — indigo → violet → fuchsia. Contrastes sur blanc, dans l'ordre :
 * 11,42 · 9,93 · 7,90 · 7,10 · 6,29 · 5,70 · 5,38 · 4,71 · 4,23 · 3,96.
 * L'ordre suit la luminance décroissante : deux parts voisines d'une même barre
 * diffèrent toujours d'au moins 0,25 point de contraste (vérifié par test).
 */
export const CHARGE_RAMP = [
  "#312e81", // indigo-900   11,42:1
  "#3730a3", // indigo-800    9,93:1
  "#4338ca", // indigo-700    7,90:1
  "#6d28d9", // violet-700    7,10:1
  "#4f46e5", // indigo-600    6,29:1
  "#7c3aed", // violet-600    5,70:1
  "#9333ea", // purple-600    5,38:1
  "#c026d3", // fuchsia-600   4,71:1
  "#8b5cf6", // violet-500    4,23:1
  "#a855f7", // purple-500    3,96:1
] as const;

/**
 * Produits — vert profond → vert d'eau. Contrastes sur blanc, dans l'ordre :
 * 9,72 · 7,68 · 5,48 · 5,02 · 3,74 · 3,30.
 */
export const PRODUIT_RAMP = [
  "#064e3b", // emerald-900   9,72:1
  "#065f46", // emerald-800   7,68:1
  "#047857", // emerald-700   5,48:1
  "#15803d", // green-700     5,02:1
  "#0d9488", // teal-600      3,74:1
  "#16a34a", // green-600     3,30:1
] as const;

const RAMPS: Record<Famille, readonly string[]> = {
  charges: CHARGE_RAMP,
  produits: PRODUIT_RAMP,
};

/** Marques d'une série unique (barres, courbes) — plus sombres que la rampe. */
export const SERIE_INK = {
  ca: "#4f46e5", // indigo-600   6,29:1
  resultatPos: "#047857", // emerald-700  5,48:1
  resultatNeg: "#be123c", // rose-700     6,29:1
  charges: "#be123c", // rose-700     6,29:1
  produits: "#047857", // emerald-700  5,48:1
  treso: "#0369a1", // sky-700      5,93:1
} as const;

/**
 * Seuils de qualité (conformité, santé) : trois encres, mesurées.
 * Le trio auparavant recopié dans quatre écrans était `#059669` / `#d97706` /
 * `#ef4444` — le rouge ne tenait que 3,76:1.
 */
export const SEUIL_INK = {
  ok: SERIE_INK.resultatPos, // 5,48:1
  warn: "#b45309", // amber-700 5,02:1
  bad: SERIE_INK.resultatNeg, // 6,29:1
} as const;

/** Encre d'un score 0–100 : 80 et plus, 60 et plus, en dessous. */
export function seuilInk(score: number): string {
  return score >= 80 ? SEUIL_INK.ok : score >= 60 ? SEUIL_INK.warn : SEUIL_INK.bad;
}

/** Rampe d'une famille, dans l'ordre (jamais une copie mutable). */
export function ramp(famille: Famille): readonly string[] {
  return RAMPS[famille];
}

/**
 * Teinte d'un index dans une rampe. Un index hors bornes est ramené dans la
 * rampe (modulo) : demander vingt parts ne fabrique jamais une teinte pâle.
 */
export function rampColor(famille: Famille, index: number): string {
  const r = ramp(famille);
  const i = Number.isFinite(index) ? Math.abs(Math.trunc(index)) % r.length : 0;
  return r[i];
}

/** Les `n` premières teintes d'une famille. */
export function rampColors(famille: Famille, n: number): string[] {
  const r = ramp(famille);
  return Array.from({ length: Math.max(0, Math.trunc(n)) }, (_, i) => r[i % r.length]);
}

/** Contrôle de la rampe : toutes les teintes atteignent le seuil non-textuel. */
export function rampIsReadable(famille: Famille, background: string = PALETTE.white): boolean {
  return ramp(famille).every((hex) => contrastRatio(hex, background) >= NON_TEXT_MIN);
}
