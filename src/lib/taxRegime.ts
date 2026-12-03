// ============================================================================
// FIMAAC — Portée des règles fiscales : régime déclaré et catégorie
//
// Constat : `Company.taxRegime` existait, était saisi à la création du dossier…
// et **n'était lu par aucun calcul**. Une entreprise déclarée « exonérée » voyait
// donc un IS et une TVA à payer, et une entreprise au forfait voyait le calcul du
// régime réel présenté comme le sien. Les règles ne portaient aucune portée : le
// moteur prenait « la » règle d'un code, quelle que soit la situation du
// contribuable.
//
// Ici, la règle déclare les régimes (et catégories) qu'elle vise, et le moteur
// ne comble pas un manque par le régime du voisin : il le dit.
// ============================================================================

import type { TaxRegime, TaxRuleRef } from "./types";

/** Libellés des régimes déjà déclarés par le dossier (aucun régime inventé). */
export const TAX_REGIME_LABELS: Record<TaxRegime, string> = {
  ri: "Réel normal",
  rs: "Réel simplifié",
  rsmi: "RSMI",
  rnc: "Résultat net comptable",
  exempt: "Exonéré",
};

export const TAX_REGIME_CODES: TaxRegime[] = ["ri", "rs", "rsmi", "rnc", "exempt"];

export interface TaxProfile {
  regime: TaxRegime;
  /** Catégorie d'entreprise déclarée (supporte les taux différenciés). */
  category?: string;
}

export function profileOfCompany(company: { taxRegime: TaxRegime; taxCategory?: string }): TaxProfile {
  return { regime: company.taxRegime, category: company.taxCategory };
}

/** Une règle sans portée vaut pour tous ; une règle avec portée doit correspondre. */
export function ruleMatchesProfile(rule: TaxRuleRef, profile: TaxProfile): boolean {
  if (rule.regimes && rule.regimes.length > 0 && !rule.regimes.includes(profile.regime)) return false;
  if (rule.categories && rule.categories.length > 0) {
    const mine = (profile.category || "").toLowerCase();
    if (!mine || !rule.categories.some((c) => c.toLowerCase() === mine)) return false;
  }
  return true;
}

type RuleResolutionStatus = "ok" | "generic" | "regime_missing" | "no_rule" | "exempt";

interface RuleResolution {
  rule: TaxRuleRef | null;
  status: RuleResolutionStatus;
  /** Message à afficher tel quel : il doit suffire à comprendre quoi faire. */
  message: string;
  /** Vrai quand le montant ne peut pas être présenté comme celui du contribuable. */
  indicativeOnly: boolean;
  /** Faux quand aucun impôt ne doit être calculé (régime exonéré). */
  shouldCompute: boolean;
  /**
   * P154 — versions versionnées mais **postérieures** à l'exercice : elles ne
   * calculent rien et le dossier doit pouvoir le constater.
   */
  versionsEcartees: string[];
}

/** Une version datée (AAAA) ne vaut qu'à partir de son exercice. */
function anneeDeVersion(version: string): number | null {
  const m = /^(\d{4})$/.exec((version || "").trim());
  return m ? Number(m[1]) : null;
}

/**
 * P154 — parmi les règles d'un même code, seules les versions applicables à
 * l'exercice calculent : la plus récente qui ne lui est pas postérieure.
 * Une version non datée reste applicable — c'est ainsi que sont versionnées
 * les règles historiques du registre, et l'écarter changerait leur sens.
 */
function versionsApplicables(
  rules: TaxRuleRef[],
  exercise?: number,
): { rules: TaxRuleRef[]; ecartees: string[]; posterieure?: string } {
  // Une seule version versionnée : il n'y a rien à choisir, et l'écarter
  // bloquerait la déclaration d'un exercice antérieur au registre.
  if (exercise === undefined || rules.length < 2) return { rules, ecartees: [] };
  const datee = (r: TaxRuleRef) => anneeDeVersion(r.version);
  const futures = rules.filter((r) => datee(r) !== null && datee(r)! > exercise);
  const applicables = rules.filter((r) => !futures.includes(r));
  const ecartees = futures.map((r) => r.version);
  if (applicables.length === 0) {
    // Registre en avance sur l'exercice : on retient la plus ancienne version et
    // on le dit — un montant sans règle datée n'est pas présenté comme acquis.
    const plusAncienne = [...rules].sort((a, b) => (datee(a) ?? 0) - (datee(b) ?? 0))[0];
    return { rules: [plusAncienne], ecartees: ecartees.filter((v) => v !== plusAncienne.version), posterieure: plusAncienne.version };
  }
  const datees = applicables
    .filter((r) => datee(r) !== null)
    .sort((a, b) => (datee(b) ?? 0) - (datee(a) ?? 0));
  const nonDatees = applicables.filter((r) => datee(r) === null);
  return { rules: datees.length > 0 ? datees : nonDatees, ecartees };
}

/**
 * Choisit la règle applicable pour un code fiscal et un profil déclaré.
 * Ordre : règle propre au régime (et à la catégorie) → exonération déclarée →
 * règle générique (annoncée comme telle) → absence explicite.
 */
export function resolveTaxRule(rules: TaxRuleRef[], code: string, profile: TaxProfile, exercise?: number): RuleResolution {
  const sameCode = rules.filter((r) => r.code === code);
  const label = TAX_REGIME_LABELS[profile.regime];

  if (sameCode.length === 0) {
    return {
      rule: null,
      status: "no_rule",
      message: `Aucune règle « ${code} » n'est versionnée dans le moteur réglementaire.`,
      indicativeOnly: true,
      shouldCompute: false,
      versionsEcartees: [],
    };
  }

  // P154 — la version applicable à l'exercice décide, pas l'ordre du registre.
  const { rules: applicables, ecartees, posterieure } = versionsApplicables(sameCode, exercise);
  const mentionVersion = posterieure
    ? ` Version ${posterieure} retenue faute de version antérieure : elle est postérieure à l'exercice ${exercise}, montant indicatif.`
    : "";
  const indicative = (verified: boolean) => !verified || Boolean(posterieure);

  const scoped = applicables.filter((r) => (r.regimes?.length || r.categories?.length));
  const exact = scoped.filter((r) => ruleMatchesProfile(r, profile));
  if (exact.length > 0) {
    return {
      rule: exact[0],
      status: "ok",
      message: `Règle propre au régime ${label}${profile.category ? ` · ${profile.category}` : ""} · version ${exact[0].version}.` + mentionVersion,
      indicativeOnly: indicative(exact[0].verified),
      shouldCompute: true,
      versionsEcartees: ecartees,
    };
  }

  // Régime exonéré : aucun impôt à calculer, et on le dit au lieu d'afficher un montant.
  if (profile.regime === "exempt") {
    return {
      rule: null,
      status: "exempt",
      message:
        `Régime déclaré : exonéré. Aucun ${code} n'est calculé ni déclaré pour ce dossier. `
        + `Si cette exonération ne couvre pas la période, corrigez le régime du dossier — le calcul reprendra aussitôt.`,
      indicativeOnly: false,
      shouldCompute: false,
      versionsEcartees: ecartees,
    };
  }

  const generic = applicables.filter((r) => !r.regimes?.length && !r.categories?.length);
  if (generic.length > 0) {
    return {
      rule: generic[0],
      status: "generic",
      message:
        `Règle générique appliquée : aucune règle propre au régime ${label}`
        + `${profile.category ? ` ni à la catégorie « ${profile.category} »` : ""} n'est versionnée. `
        + `Version ${generic[0].version} · montants indicatifs, à confirmer (source OTR).` + mentionVersion,
      indicativeOnly: true,
      shouldCompute: true,
      versionsEcartees: ecartees,
    };
  }

  const other = scoped[0];
  const otherLabel = other?.regimes?.[0] ? TAX_REGIME_LABELS[other.regimes[0]] : "un autre régime";
  return {
    rule: null,
    status: "regime_missing",
    message:
      `Aucune règle « ${code} » ne couvre le régime ${label}. Les règles versionnées visent ${otherLabel} : `
      + `les appliquer ici donnerait un montant faux. Déclarez la règle applicable (source OTR) avant d'établir la déclaration.`
      + mentionVersion,
    indicativeOnly: true,
    shouldCompute: false,
    versionsEcartees: ecartees,
  };
}

/** Libellé court du profil, pour les écrans et les déclarations. */
export function describeProfile(profile: TaxProfile): string {
  return profile.category ? `Régime ${TAX_REGIME_LABELS[profile.regime]} · ${profile.category}` : `Régime ${TAX_REGIME_LABELS[profile.regime]}`;
}

/** Contrôle de saisie d'une catégorie : on refuse ce qui n'est pas exploitable. */
export function validateCategory(input: string): { ok: boolean; error?: string; value?: string } {
  const value = (input || "").trim();
  if (value.length > 40) return { ok: false, error: "Catégorie trop longue (40 caractères maximum)." };
  return { ok: true, value: value || undefined };
}
