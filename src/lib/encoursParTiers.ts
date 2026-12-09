/**
 * P140 — L'écart de la balance âgée a un nom : le tiers.
 *
 * La P135 réconciliait la balance âgée avec le solde des comptes collectifs, et
 * savait dire deux choses : « une ligne sans tiers l'explique » ou « rien ne
 * l'explique ». Entre les deux, il y avait un angle mort : **quel tiers** porte
 * l'écart, et **pourquoi**.
 *
 * Ici, une partition honnête du solde collectif — trois seaux qui doivent
 * couvrir exactement ce solde :
 *
 *   - les lignes **rattachées à un tiers connu** (une par fiche, avec son écart) ;
 *   - les lignes **sans tiers** (déjà comptées par la P135) ;
 *   - les lignes qui portent un identifiant de tiers **inconnu du dossier**
 *     (cicatrice d'une suppression d'avant la P139).
 *
 * Chaque écart de fiche a une cause **nommée ou aucune** : une ligne lettrée
 * (le lettrage est souverain), ou une ligne imputée à un autre compte que son
 * collectif. On n'invente pas la troisième.
 *
 * Aucune fonction de ce module n'écrit en base, ni ne formate pour l'écran.
 */
import type { JournalEntry, ThirdParty } from "./types";
import { montantLettre } from "./lettragePartiel";

const PREFIXES_DEFAUT = ["40", "41"] as const;

interface TotalAgee {
  /** Identifiant de la fiche. */
  id: string;
  /** Total **compensé** de la balance âgée pour cette fiche (0 si absente). */
  total: number;
}

interface EcartFiche {
  id: string;
  code: string;
  name: string;
  collective: string;
  /** Total de la balance âgée (encours restant après compensation). */
  encours: number;
  /** Solde au grand livre des lignes portant cette fiche sur un compte collectif. */
  solde: number;
  /** `solde - encours` : ce que la balance âgée ne couvre pas pour cette fiche. */
  ecart: number;
  /** Les causes **constatées**, dans l'ordre : lettrage, puis imputation. */
  motifs: string[];
}

interface PartitionEnCours {
  /** Fiches dont l'écart n'est pas nul, du plus gros au plus petit en valeur absolue. */
  parTiers: EcartFiche[];
  /** Solde des lignes collectives validées **sans aucun tiers**. */
  sansTiers: number;
  /** Solde des lignes qui portent un identifiant de tiers absent du dossier. */
  tiersInconnus: number;
  /** Somme des écarts par fiche (positif = le grand livre porte plus que la balance âgée). */
  ecartParTiers: number;
  /** Solde des lignes rattachées à une fiche connue, y compris celles dont l'écart est nul. */
  soldeFiches: number;
}

const estCollectif = (code: string, prefixes: readonly string[]) => prefixes.some((p) => (code || "").startsWith(p));

/** Arrondi au centime : un écart de 0,0000001 n'est pas un écart. */
const centimes = (n: number) => Math.round(n * 100) / 100;

const montant = (n: number, langue: "fr" | "en") => new Intl.NumberFormat(langue === "en" ? "en-GB" : "fr-FR").format(Math.abs(centimes(n)));

/**
 * Répartit le solde collectif entre les fiches, les lignes sans tiers et les
 * tiers inconnus, et explique l'écart de chaque fiche quand une cause existe.
 */
export function partitionnerEnCours(
  entries: readonly JournalEntry[],
  tiers: readonly ThirdParty[],
  agee: readonly TotalAgee[],
  prefixes: readonly string[] = PREFIXES_DEFAUT,
  langue: "fr" | "en" = "fr",
): PartitionEnCours {
  const encoursParFiche = new Map(agee.map((a) => [a.id, a.total]));
  const connus = new Set(tiers.map((t) => t.id));
  const soldes = new Map<string, { solde: number; lettres: number; malImputees: number; comptes: Set<string> }>();
  let sansTiers = 0;
  let tiersInconnus = 0;

  for (const e of entries) {
    if (e.status !== "validated") continue;
    for (const l of e.lines) {
      if (!estCollectif(l.accountId, prefixes)) continue;
      const montantLigne = (l.debit || 0) - (l.credit || 0);
      if (!l.thirdPartyId) {
        sansTiers += montantLigne;
        continue;
      }
      if (!connus.has(l.thirdPartyId)) {
        tiersInconnus += montantLigne;
        continue;
      }
      const fiche = tiers.find((t) => t.id === l.thirdPartyId)!;
      const cumul = soldes.get(fiche.id) ?? { solde: 0, lettres: 0, malImputees: 0, comptes: new Set<string>() };
      cumul.solde += montantLigne;
      // P150 — une ligne partiellement lettrée ne sort de l'encours que de sa
      // part lettrée : le motif de l'écart doit dire la même chose.
      const lettre = montantLettre(l);
      if (lettre > 0) cumul.lettres += montantLigne > 0 ? lettre : -lettre;
      if (l.accountId !== fiche.collective) {
        cumul.malImputees += montantLigne;
        cumul.comptes.add(l.accountId);
      }
      soldes.set(fiche.id, cumul);
    }
  }

  const parTiers: EcartFiche[] = [];
  let soldeFiches = 0;
  for (const t of tiers) {
    const cumul = soldes.get(t.id) ?? { solde: 0, lettres: 0, malImputees: 0, comptes: new Set<string>() };
    const encours = centimes(encoursParFiche.get(t.id) ?? 0);
    const solde = centimes(cumul.solde);
    const ecart = centimes(solde - encours);
    soldeFiches += solde;
    if (ecart === 0) continue;
    const motifs: string[] = [];
    if (centimes(cumul.lettres) !== 0) {
      motifs.push(langue === "en"
        ? `${montant(cumul.lettres, langue)} FCFA of matched lines: matching removes them from the aged balance, not from the ledger.`
        : `${montant(cumul.lettres, langue)} FCFA de lignes lettrées : le lettrage sort de la balance âgée, pas du grand livre.`);
    }
    if (centimes(cumul.malImputees) !== 0) {
      const comptes = [...cumul.comptes].sort().join(", ");
      motifs.push(langue === "en"
        ? `${montant(cumul.malImputees, langue)} FCFA allocated to account ${comptes} instead of its collective account ${t.collective}.`
        : `${montant(cumul.malImputees, langue)} FCFA imputés au compte ${comptes} au lieu de son collectif ${t.collective}.`);
    }
    parTiers.push({ id: t.id, code: t.code, name: t.name, collective: t.collective, encours, solde, ecart, motifs });
  }
  parTiers.sort((a, b) => Math.abs(b.ecart) - Math.abs(a.ecart) || a.code.localeCompare(b.code));

  return {
    parTiers,
    sansTiers: centimes(sansTiers),
    tiersInconnus: centimes(tiersInconnus),
    ecartParTiers: centimes(parTiers.reduce((s, f) => s + f.ecart, 0)),
    soldeFiches: centimes(soldeFiches),
  };
}
