// Formatting helpers — FCFA / XOF, Africa/Lome, fr-FR
// Amounts are stored as INTEGER FCFA (XOF has no centime subdivision).
// Never use naive floating point for financial math — operate on integers.

import { parseMontant } from "./montant";

export function uid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return "id-" + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

/** Format an integer FCFA amount: 1250000 -> "1 250 000 FCFA" */
export function fcfa(amount: number, langue: "fr" | "en" = "fr"): string {
  const n = Math.round(amount || 0);
  const grouped = new Intl.NumberFormat(langue === "en" ? "en-GB" : "fr-FR", {
    maximumFractionDigits: 0,
  }).format(Math.abs(n));
  // Remplace l'espace fin insécable (U+202F / U+00A0) par un espace standard plus large
  const widened = grouped.replace(/[\u202F\u00A0]/g, " ");
  const sign = n < 0 ? "−" : "";
  return `${sign}${widened} FCFA`;
}

/** Compact money for charts/KPIs: 1_250_000 -> "1,25 M" */
export function fcfaCompact(amount: number, langue: "fr" | "en" = "fr"): string {
  const n = Math.abs(amount || 0);
  if (n >= 1_000_000_000) return (amount / 1_000_000_000).toFixed(2) + (langue === "en" ? " B" : " Md");
  if (n >= 1_000_000) return (amount / 1_000_000).toFixed(2) + " M";
  if (n >= 1_000) return (amount / 1_000).toFixed(0) + " k";
  return String(amount);
}

/**
 * Parse a user-typed money string to integer FCFA.
 * M7 — remplace l'ancien `replace(/[^\d-]/g,"")` qui transformait « 1,5 M » en 15
 * et « 1.5 » en 15 (erreur de ×10 sur toute saisie décimale).
 * Gère : « 1 250 000 » · « 1,5 » · « 1,5 M » · « 250 k » · « (500 000) » · « -500 000 ».
 * Heuristique de séparateur identique à parseAmount (importers.ts).
 */
export function parseFcfa(input: string): number {
  if (input == null) return 0;
  let s = String(input).trim();
  if (!s) return 0;
  // Seule règle propre à la saisie : les multiplicateurs compacts (« 1,5 M »,
  // « 250 k »). Tout le reste — signes, monnaie, suffixe D/C, séparateurs —
  // est jugé une seule fois, dans `montant.ts`.
  let mult = 1;
  if (/[Mm]\s*$/.test(s)) { mult = 1_000_000; s = s.replace(/[Mm]\s*$/, ""); }
  else if (/[kK]\s*$/.test(s)) { mult = 1_000; s = s.replace(/[kK]\s*$/, ""); }
  if (!s || s === ".") return 0;
  const n = parseMontant(s);
  if (n === null) return 0;
  return Math.round(n * mult);
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Africa/Lome",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Africa/Lome",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function relativeTime(iso: string | null | undefined, langue: "fr" | "en" = "fr"): string {
  if (!iso) return "—";
  const d = new Date(iso).getTime();
  const now = Date.now();
  const diff = Math.round((d - now) / 1000);
  const abs = Math.abs(diff);
  const rtf = new Intl.RelativeTimeFormat(langue === "en" ? "en-GB" : "fr-FR", { numeric: "auto" });
  if (abs < 60) return rtf.format(Math.round(diff), "second");
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  if (abs < 2592000) return rtf.format(Math.round(diff / 86400), "day");
  if (abs < 31536000) return rtf.format(Math.round(diff / 2592000), "month");
  return rtf.format(Math.round(diff / 31536000), "year");
}

/**
 * m7 — Bornes de jour calculées en Africa/Lome (GMT+0, donc composants UTC),
 * alignées sur formatDate qui force déjà ce fuseau. Avant : minuit local du
 * navigateur → une échéance « aujourd'hui » devenait « demain » hors zone GMT.
 */
export function daysUntil(iso: string): number {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 0;
  const day = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  const now = new Date();
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.round((day - today) / 86400000);
}

export function pct(value: number): string {
  return `${value.toFixed(value % 1 === 0 ? 0 : 1)} %`;
}


