/**
 * P38 — Le pays d'un tiers : la donnée qui manquait pour lire un achat étranger.
 *
 * La P35 a livré l'autoliquidation, mais elle ne pouvait être que **déclarée** :
 * la base ne portait aucun pays, donc un achat intracommunautaire ne se
 * distinguait pas d'un achat local. Ce module apporte la lecture minimale —
 * un catalogue de pays, leur zone, et le régime de TVA qui en découle — sans
 * jamais décider à la place de l'utilisateur : il **signale**, il ne
 * comptabilise pas.
 *
 * Trois régimes, une seule règle : le pays déclaré sur la fiche du tiers.
 * - `national` : Togo — TVA facturée par le fournisseur, cas ordinaire ;
 * - `intracommunautaire` : espace UEMOA — la TVA est due par l'acheteur, donc
 *   à autoliquidér (code `AUTOLIQ` de la P35) ;
 * - `import` : hors zone — la TVA est perçue à l'importation, pièce douanière
 *   à l'appui ; elle ne s'improvise pas dans le journal des ventes.
 *
 * Ce classement est une grille de lecture, pas un avis fiscal : il sert à
 * attirer l'œil sur un achat qui mérite une vérification, jamais à poster une
 * écriture.
 */

export type Zone = "UEMOA" | "CEMAC" | "UE" | "AUTRE";
export type RegimeTva = "national" | "intracommunautaire" | "import";

export interface Pays {
  /** Code ISO 3166-1 alpha-2. */
  code: string;
  label: string;
  zone: Zone;
}

/** Pays d'établissement proposés. Un tiers sans pays est réputé togolais. */
export const PAYS: Pays[] = [
  // UEMOA — la zone où un achat chez un fournisseur établi hors du Togo relève
  // de l'autoliquidation par l'acheteur.
  { code: "TG", label: "Togo", zone: "UEMOA" },
  { code: "BJ", label: "Bénin", zone: "UEMOA" },
  { code: "BF", label: "Burkina Faso", zone: "UEMOA" },
  { code: "CI", label: "Côte d'Ivoire", zone: "UEMOA" },
  { code: "GW", label: "Guinée-Bissau", zone: "UEMOA" },
  { code: "ML", label: "Mali", zone: "UEMOA" },
  { code: "NE", label: "Niger", zone: "UEMOA" },
  { code: "SN", label: "Sénégal", zone: "UEMOA" },
  // CEMAC — voisins, autre zone douanière et fiscale.
  { code: "CM", label: "Cameroun", zone: "CEMAC" },
  { code: "CF", label: "République centrafricaine", zone: "CEMAC" },
  { code: "CG", label: "Congo", zone: "CEMAC" },
  { code: "GA", label: "Gabon", zone: "CEMAC" },
  { code: "GQ", label: "Guinée équatoriale", zone: "CEMAC" },
  { code: "TD", label: "Tchad", zone: "CEMAC" },
  // Hors zone — importation.
  { code: "NG", label: "Nigeria", zone: "AUTRE" },
  { code: "GH", label: "Ghana", zone: "AUTRE" },
  { code: "MA", label: "Maroc", zone: "AUTRE" },
  { code: "ZA", label: "Afrique du Sud", zone: "AUTRE" },
  { code: "FR", label: "France", zone: "UE" },
  { code: "BE", label: "Belgique", zone: "UE" },
  { code: "DE", label: "Allemagne", zone: "UE" },
  { code: "NL", label: "Pays-Bas", zone: "UE" },
  { code: "IT", label: "Italie", zone: "UE" },
  { code: "ES", label: "Espagne", zone: "UE" },
  { code: "PT", label: "Portugal", zone: "UE" },
  { code: "GB", label: "Royaume-Uni", zone: "AUTRE" },
  { code: "US", label: "États-Unis", zone: "AUTRE" },
  { code: "CA", label: "Canada", zone: "AUTRE" },
  { code: "BR", label: "Brésil", zone: "AUTRE" },
  { code: "CN", label: "Chine", zone: "AUTRE" },
  { code: "IN", label: "Inde", zone: "AUTRE" },
  { code: "AE", label: "Émirats arabes unis", zone: "AUTRE" },
  { code: "TR", label: "Turquie", zone: "AUTRE" },
  { code: "LB", label: "Liban", zone: "AUTRE" },
];

/** Le pays du dossier — le seul « national » de la grille. */
export const PAYS_DEFAUT = "TG";

const PAR_CODE = new Map(PAYS.map((p) => [p.code, p]));

/** Normalise un pays saisi : code ISO en majuscules, vide si inconnu. */
export function normalizePays(code: string | null | undefined): string {
  const c = String(code ?? "").trim().toUpperCase();
  return PAR_CODE.has(c) ? c : "";
}

/** Pays du dossier : le code déclaré sur la société, à défaut le Togo. */
export function paysDossierDe(company: { country?: string | null } | null | undefined): string {
  return normalizePays(company?.country) || PAYS_DEFAUT;
}

/** Pays d'un tiers : le code déclaré, ou le pays du dossier s'il est absent. */
export function paysDe(
  tiers: { country?: string | null } | null | undefined,
  dossier: string = PAYS_DEFAUT,
): string {
  const declared = normalizePays(tiers?.country);
  return declared || normalizePays(dossier) || PAYS_DEFAUT;
}

/** Fiche pays (libellé, zone) ; `null` si le pays est hors catalogue. */
export function paysInfo(code: string | null | undefined): Pays | null {
  const c = normalizePays(code);
  return c ? PAR_CODE.get(c) ?? null : null;
}

/** Zone du pays du dossier. */
export function zoneDe(code: string | null | undefined): Zone {
  return paysInfo(paysDe({ country: code }))?.zone ?? "AUTRE";
}

/** Code pays tel que déclaré (majuscules), même hors catalogue ; vide si absent. */
export function paysCode(tiers: { country?: string | null } | null | undefined): string {
  return String(tiers?.country ?? "").trim().toUpperCase();
}

/** Libellé lisible d'un pays ; un code hors catalogue est nommé, pas traduit. */
export function paysLabel(code: string | null | undefined): string {
  const c = normalizePays(code);
  if (c) return PAR_CODE.get(c)!.label;
  const raw = String(code ?? "").trim().toUpperCase();
  return raw ? `${raw} (hors catalogue)` : PAR_CODE.get(PAYS_DEFAUT)!.label;
}

/**
 * Espace fiscal d'un pays : c'est lui qui décide si un achat est
 * « intracommunautaire » (même espace que le dossier) ou importé.
 *
 * Un pays de la zone `AUTRE` forme son **propre** espace : la France et la
 * Chine sont toutes deux « hors UEMOA », mais un dossier français n'autoliquide
 * pas un achat chinois. Sans ce découpage, la P38 aurait classé tout achat
 * hors-Afrique comme intracommunautaire.
 */
export function espaceTva(code: string | null | undefined): string {
  const c = normalizePays(code);
  if (!c) return "INCONNU";
  const zone = PAR_CODE.get(c)!.zone;
  return zone === "AUTRE" ? `AUTRE:${c}` : zone;
}

/**
 * Régime de TVA d'un tiers, déduit de son pays.
 * Un pays inconnu est traité comme étranger **et non intracommunautaire** :
 * dans le doute, le contrôle demande une vérification plutôt que de supposer
 * une autoliquidation.
 */
export function regimeTvaTiers(
  tiers: { country?: string | null } | null | undefined,
  dossier: string = PAYS_DEFAUT,
): RegimeTva {
  const paysDossier = normalizePays(dossier) || PAYS_DEFAUT;
  const raw = String(tiers?.country ?? "").trim();
  if (!raw) return "national"; // pays absent : le tiers est réputé établi au pays du dossier
  const declared = normalizePays(raw);
  // Un code saisi mais hors catalogue n'est **pas** le pays du dossier : on le
  // traite comme étranger, et l'absence de zone UEMOA connue interdit de
  // supposer une autoliquidation.
  if (!declared) return "import";
  if (declared === paysDossier) return "national";
  // Un fournisseur du même espace fiscal que le dossier relève de
  // l'autoliquidation ; hors espace, de l'importation. Le « national » dépend
  // donc du dossier, pas d'un pays codé en dur.
  return espaceTva(declared) === espaceTva(paysDossier) ? "intracommunautaire" : "import";
}

/** Un tiers est étranger dès que son pays diffère de celui du dossier. */
export function tiersEtranger(
  tiers: { country?: string | null } | null | undefined,
  dossier: string = PAYS_DEFAUT,
): boolean {
  return regimeTvaTiers(tiers, dossier) !== "national";
}

/** Ce que le régime impose, en une phrase — affichée à côté du pays choisi. */
export function regimeTvaLabel(regime: RegimeTva): string {
  switch (regime) {
    case "national":
      return "TVA facturée par le fournisseur (cas ordinaire).";
    case "intracommunautaire":
      return "Achat dans la même zone que le dossier : la TVA est due par l'acheteur — autoliquidation (code AUTOLIQ).";
    default:
      return "Achat hors zone : TVA perçue à l'importation, sur pièce douanière.";
  }
}
