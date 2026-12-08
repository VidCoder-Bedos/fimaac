// ============================================================================
// FIMAAC — Clients et fournisseurs non affectés
//
// Le contrôle du FEC signalait déjà « 62 lignes de tiers sans auxiliaire » sur
// le dossier de démonstration. Mais aucune action ne permettait de corriger :
// le contrôle était vrai et inutile. Ce module prépare la liste à traiter et
// son regroupement, pour que la correction se fasse en un clic par compte.
// ============================================================================

import type { JournalEntry, ThirdParty } from "./types";
import { messageRefus } from "./refusAction";

/** Compte de tiers : 40x (fournisseurs) ou 41x (clients), comme dans le FEC. */
export function isThirdPartyAccount(accountCode: string): boolean {
  return /^(40|41)/.test(String(accountCode ?? ""));
}

/** Nature attendue du tiers d'après le compte collectif. */
export function expectedTierType(accountCode: string): "customer" | "supplier" | null {
  const code = String(accountCode ?? "");
  if (code.startsWith("40")) return "supplier";
  if (code.startsWith("41")) return "customer";
  return null;
}

/** Collectif à trois chiffres : 4011 et 4012 partagent 401. */
export function collectiveOf(accountCode: string): string {
  return String(accountCode ?? "").slice(0, 3);
}

interface MissingTierLine {
  entryId: string;
  entryNumber: string;
  date: string;
  accountId: string;
  lineIndex: number;
  label: string;
  /** Débit − crédit : le sens suffit à savoir si le tiers doit être client ou fournisseur. */
  amount: number;
}

interface MissingTierGroup {
  accountId: string;
  collective: string;
  expectedType: "customer" | "supplier" | null;
  lines: MissingTierLine[];
  /** Somme des valeurs absolues, pour mesurer l'enjeu du compte. */
  totalAmount: number;
}

/**
 * Lignes de comptes de tiers sans tiers identifié.
 * On ne regarde que les lignes : une écriture peut porter un tiers sur une ligne
 * et pas sur l'autre (écart de lettrage impossible à expliquer ensuite).
 */
export function missingThirdPartyLines(entries: JournalEntry[], companyId?: string): MissingTierLine[] {
  const out: MissingTierLine[] = [];
  for (const entry of entries) {
    if (companyId && entry.companyId !== companyId) continue;
    entry.lines.forEach((line, lineIndex) => {
      if (!isThirdPartyAccount(line.accountId)) return;
      if (line.thirdPartyId) return;
      // Une ligne entièrement nulle (contrepartie vide) n'a pas de tiers à porter.
      if (!line.debit && !line.credit) return;
      out.push({
        entryId: entry.id,
        entryNumber: entry.number,
        date: entry.date,
        accountId: line.accountId,
        lineIndex,
        label: line.label || entry.label,
        amount: (line.debit || 0) - (line.credit || 0),
      });
    });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.entryNumber.localeCompare(b.entryNumber));
}

/** Regroupement par compte collectif : c'est à ce niveau qu'on affecte. */
export function groupMissingTiers(lines: MissingTierLine[]): MissingTierGroup[] {
  const map = new Map<string, MissingTierGroup>();
  for (const l of lines) {
    const key = l.accountId;
    const group = map.get(key) || {
      accountId: key,
      collective: collectiveOf(key),
      expectedType: expectedTierType(key),
      lines: [],
      totalAmount: 0,
    };
    group.lines.push(l);
    group.totalAmount += Math.abs(l.amount);
    map.set(key, group);
  }
  return [...map.values()].sort((a, b) => b.lines.length - a.lines.length || a.accountId.localeCompare(b.accountId));
}

/**
 * P75 — un tiers est-il **compatible** avec ce compte ?
 *
 * Même collectif (4011 avec 4011), ou à défaut même nature (un fournisseur sur
 * un compte fournisseur). C'est la seule définition de la compatibilité : elle
 * sert à l'écran de saisie (options proposées) et au classement ci-dessous.
 */
export function tierCompatibleAvecCompte(tiers: ThirdParty, accountCode: string): boolean {
  if (collectiveOf(tiers.collective || "") === collectiveOf(accountCode)) return true;
  const attendu = expectedTierType(accountCode);
  return Boolean(attendu && tiers.type === attendu);
}

/**
 * Options réellement proposables dans la saisie d'écriture : les tiers
 * compatibles seulement. Un client n'a rien à faire sur un compte fournisseur ;
 * proposer les trois et compter sur le classement laissait le choix d'un
 * rattachement faux.
 */
export function tiersEligibles(tiers: ThirdParty[], accountCode: string, companyId?: string): ThirdParty[] {
  const scoped = companyId ? tiers.filter((t) => t.companyId === companyId) : tiers;
  return scoped
    .filter((t) => tierCompatibleAvecCompte(t, accountCode))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Tiers proposables pour une affectation en masse : ceux du bon collectif
 * d'abord, puis ceux du bon type — la liste reste **complète**, parce qu'un
 * dossier ancien peut avoir rattaché un tiers d'un autre collectif et qu'il faut
 * pouvoir le refaire.
 */
export function tiersForAccount(tiers: ThirdParty[], accountCode: string, companyId?: string): ThirdParty[] {
  const scoped = companyId ? tiers.filter((t) => t.companyId === companyId) : tiers;
  const collective = collectiveOf(accountCode);
  const expected = expectedTierType(accountCode);
  const rank = (t: ThirdParty) => {
    if (collectiveOf(t.collective || "") === collective) return 0;
    if (expected && t.type === expected) return 1;
    return 2;
  };
  return [...scoped].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
}

/** Résumé d'une affectation en masse, pour l'annoncer avant de l'exécuter. */
export function describeAssignment(group: MissingTierGroup, tier: ThirdParty): string {
  const n = group.lines.length;
  const valeurs = { n, compte: group.accountId, code: tier.code, nom: tier.name };
  return messageRefus(n > 1 ? "ASSIGNATION_LIGNES" : "ASSIGNATION_UNE_LIGNE", valeurs);
}

// ============================================================================
// P76 — Un tiers et un compte doivent s'accorder
//
// La P75 a retiré le client de la liste d'un compte fournisseur — à l'écran.
// L'action, elle, acceptait encore n'importe quel tiers sur n'importe quel
// compte : c'était une règle d'interface, pas une règle de dossier. Ici la
// règle est vérifiée là où l'écriture naît (`addEntry`, `updateEntry`), et le
// refus est **motivé** : il nomme la ligne, le tiers et le compte.
//
// Ce qui reste permis, volontairement : une ligne de tiers **sans** tiers
// (les écritures anciennes doivent rester modifiables — c'est la P75), et
// l'affectation en masse d'un tiers d'un autre collectif depuis l'écran
// Comptabilité (un dossier repris doit pouvoir rattacher un auxiliaire
// historique). La compatibilité, elle, ne se négocie pas dans la saisie.
// ============================================================================

/** Une ligne d'écriture telle qu'elle arrive à l'action. */
interface LigneTiers {
  accountId: string;
  tierId?: string | null;
}

/**
 * P78 — le motif d'une seule ligne, sans son numéro.
 *
 * C'est la règle de la P76, extraite pour être réutilisable par le balayage des
 * écritures **déjà** enregistrées : dans un écran ou un export, « Ligne 1 » ne
 * veut rien dire — c'est la pièce qui parle. La formulation ne change pas d'un
 * chemin à l'autre, parce que c'est la même fonction qui la produit.
 */
export function motifIncoherenceLigne(
  accountId: string,
  tierId: string | null | undefined,
  tiers: ThirdParty[],
): string | null {
  const id = (tierId ?? "").trim();
  if (!id) return null;
  const tiersTrouve = tiers.find((t) => t.id === id);
  if (!tiersTrouve) return messageRefus("TIERS_INCONNU_DOSSIER", { id });
  if (!isThirdPartyAccount(accountId)) {
    return messageRefus("TIERS_COMPTE_NON_TIERS", { compte: accountId });
  }
  if (!tierCompatibleAvecCompte(tiersTrouve, accountId)) {
    const nature = messageRefus(tiersTrouve.type === "supplier" ? "NATURE_FOURNISSEUR" : "NATURE_CLIENT");
    const attendu = messageRefus(expectedTierType(accountId) === "supplier" ? "NATURE_FOURNISSEUR" : "NATURE_CLIENT");
    return messageRefus("TIERS_NATURE_INCOMPATIBLE", { code: tiersTrouve.code, nature, compte: accountId, attendu });
  }
  return null;
}

/**
 * Motifs d'incohérence entre comptes et tiers, un par ligne fautive.
 * Liste vide = tout s'accorde.
 */
export function incoherencesTiers(lignes: LigneTiers[], tiers: ThirdParty[]): string[] {
  const motifs: string[] = [];
  lignes.forEach((l, i) => {
    const motif = motifIncoherenceLigne(l.accountId, l.tierId, tiers);
    if (motif) motifs.push(`Ligne ${i + 1} : ${motif}`);
  });
  return motifs;
}

// ============================================================================
// P78 — Le balayage des écritures déjà incohérentes
//
// La P76 refuse les nouvelles incohérences. Elle ne dit rien de celles qui sont
// déjà au journal — importées, reprises, ou saisies avant la règle. Une règle
// qui ne vaut que pour l'avenir laisse un dossier faux se croire propre : ici
// on **regarde** le journal entier, ligne par ligne, et on nomme la pièce.
// ============================================================================

/** Une ligne du journal dont le tiers ne s'accorde pas avec le compte. */
export interface LigneIncoherente {
  entryId: string;
  entryNumber: string;
  date: string;
  accountId: string;
  lineIndex: number;
  label: string;
  /** Débit − crédit : le sens dit ce que la ligne prétend faire. */
  amount: number;
  tierId: string;
  tierCode: string;
  tierName: string;
  /** Nature attendue par le compte (null : compte qui n'est pas un compte de tiers). */
  attendu: "customer" | "supplier" | null;
  /** Nature réelle du tiers (null : tiers inconnu du dossier). */
  nature: "customer" | "supplier" | null;
  /** Motif sans numéro de ligne : c'est la pièce qui identifie la faute. */
  motif: string;
}

/**
 * Toutes les lignes **déjà enregistrées** dont le tiers ne s'accorde pas avec
 * son compte. Triées par date, puis par pièce, puis par ligne : le balayage se
 * lit comme un journal, pas comme une liste de hasards.
 */
export function lignesIncoherentes(
  entries: JournalEntry[],
  tiers: ThirdParty[],
  companyId?: string,
): LigneIncoherente[] {
  const out: LigneIncoherente[] = [];
  for (const entry of entries) {
    if (companyId && entry.companyId !== companyId) continue;
    entry.lines.forEach((line, lineIndex) => {
      const motif = motifIncoherenceLigne(line.accountId, line.thirdPartyId, tiers);
      if (!motif) return;
      const tiersTrouve = tiers.find((t) => t.id === line.thirdPartyId);
      out.push({
        entryId: entry.id,
        entryNumber: entry.number,
        date: entry.date,
        accountId: line.accountId,
        lineIndex,
        label: line.label || entry.label,
        amount: (line.debit || 0) - (line.credit || 0),
        tierId: String(line.thirdPartyId),
        tierCode: tiersTrouve?.code || "?",
        tierName: tiersTrouve?.name || "tiers absent du dossier",
        attendu: expectedTierType(line.accountId),
        nature: tiersTrouve?.type || null,
        motif,
      });
    });
  }
  return out.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      a.entryNumber.localeCompare(b.entryNumber) ||
      a.lineIndex - b.lineIndex,
  );
}
