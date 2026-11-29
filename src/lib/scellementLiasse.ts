// ============================================================================
// FIMAAC — P66 : sceller la liasse, pour qu'elle puisse dire qu'elle n'a pas bougé
//
// La liasse se recalcule à chaque affichage : balances importées + écritures +
// liquidation. Rien ne permettait de dire si la liasse d'aujourd'hui est celle
// d'hier. Le journal d'audit est chaîné depuis la P2 ; le livrable le plus
// opposable du produit, lui, ne l'était pas.
//
// Ce qu'on fait ici : une **empreinte canonique** des chiffres, une comparaison
// qui **nomme** les postes qui ont bougé, et un re-scellement qui exige un motif.
//
// Ce qu'on ne fait pas (et qu'il faut dire) : sans ancrage serveur ni signature,
// un scellement local n'est **pas une preuve** — c'est un contrôle de cohérence.
// Recalculer l'empreinte est à la portée de qui édite le stockage : on détecte
// l'écart, on ne l'empêche pas.
// ============================================================================
import { sha256 } from "./auditChain";
import type { LiasseStatements } from "./liasse";
import type { LiasseSeal } from "./types";

/** Un poste de la liasse, tel qu'il entre dans l'empreinte. */
export interface FigureLiasse {
  /** Identifiant stable (jamais un libellé : un libellé change). */
  code: string;
  label: string;
  montant: number;
}

export type EtatScellement = "absent" | "intact" | "modifie";

export interface EcartFigure {
  code: string;
  label: string;
  avant: number;
  apres: number;
  auScellement: boolean;
  maintenant: boolean;
}

export interface VerdictScellement {
  etat: EtatScellement;
  empreinteActuelle: string;
  empreinteScellee: string | null;
  /** Postes qui ont bougé (vide pour `absent` et `intact`). */
  ecarts: EcartFigure[];
}

const centimes = (n: number) => Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;

/**
 * Empreinte canonique : les postes triés par code, montants au centime, puis
 * SHA-256. Deux liasses identiques donnent la même empreinte **quel que soit
 * l'ordre d'affichage** — sinon l'empreinte ne dirait rien.
 */
export function empreinteFigures(figures: FigureLiasse[]): string {
  const canonique = [...figures]
    .map((f) => ({ code: String(f.code), montant: centimes(f.montant) }))
    .sort((a, b) => a.code.localeCompare(b.code))
    .map((f) => `${f.code}=${f.montant.toFixed(2)}`)
    .join("\n");
  return sha256(`FIMAAC-LIASSE-v1\n${canonique}`);
}

/**
 * Les chiffres qui engagent la liasse : bilan, résultat, liquidation. Ce sont
 * ceux qu'un vérificateur rapproche du dépôt — pas les totaux intermédiaires.
 */
export function figuresDeLiasse(input: {
  statements: Pick<LiasseStatements, "bilan" | "result">;
  liquidation?: {
    resultatFiscal?: number;
    chiffreAffaires?: number;
    impotDu?: number;
    resteAPayer?: number;
  } | null;
}): FigureLiasse[] {
  const { bilan, result } = input.statements;
  const figures: FigureLiasse[] = [
    { code: "bilan.actifTotal", label: "Total actif", montant: bilan.actifTotal },
    { code: "bilan.passifTotal", label: "Total passif", montant: bilan.passifTotal },
    { code: "resultat.produits", label: "Produits", montant: result.produits },
    { code: "resultat.charges", label: "Charges", montant: result.charges },
    { code: "resultat.resultat", label: "Résultat comptable", montant: result.resultat },
  ];
  const l = input.liquidation;
  if (l) {
    if (l.chiffreAffaires !== undefined) figures.push({ code: "fiscal.chiffreAffaires", label: "Chiffre d'affaires fiscal", montant: l.chiffreAffaires });
    if (l.resultatFiscal !== undefined) figures.push({ code: "fiscal.resultatFiscal", label: "Résultat fiscal", montant: l.resultatFiscal });
    if (l.impotDu !== undefined) figures.push({ code: "fiscal.impotDu", label: "Impôt sur les sociétés dû", montant: l.impotDu });
    if (l.resteAPayer !== undefined) figures.push({ code: "fiscal.resteAPayer", label: "Reste à payer", montant: l.resteAPayer });
  }
  return figures;
}

/**
 * Compare un scellement aux chiffres du moment.
 *
 * - sans scellement → `absent` ;
 * - empreintes identiques → `intact` ;
 * - sinon → `modifie`, avec **la liste des postes** qui ont bougé (ajoutés,
 *   disparus ou déplacés).
 */
export function verifierScellement(
  seal: Pick<LiasseSeal, "empreinte" | "figures"> | null | undefined,
  figures: FigureLiasse[],
): VerdictScellement {
  const empreinteActuelle = empreinteFigures(figures);
  if (!seal) {
    return { etat: "absent", empreinteActuelle, empreinteScellee: null, ecarts: [] };
  }
  if (seal.empreinte === empreinteActuelle) {
    return { etat: "intact", empreinteActuelle, empreinteScellee: seal.empreinte, ecarts: [] };
  }
  const avant = new Map(seal.figures.map((f) => [f.code, f]));
  const apres = new Map(figures.map((f) => [f.code, f]));
  const codes = [...new Set([...avant.keys(), ...apres.keys()])].sort();
  const ecarts: EcartFigure[] = [];
  for (const code of codes) {
    const a = avant.get(code);
    const b = apres.get(code);
    const ma = centimes(a?.montant ?? 0);
    const mb = centimes(b?.montant ?? 0);
    if (ma === mb && Boolean(a) === Boolean(b)) continue;
    ecarts.push({
      code,
      label: b?.label ?? a?.label ?? code,
      avant: ma,
      apres: mb,
      auScellement: Boolean(a),
      maintenant: Boolean(b),
    });
  }
  return { etat: "modifie", empreinteActuelle, empreinteScellee: seal.empreinte, ecarts };
}

/** Empreinte courte, lisible à l'écran — jamais utilisée pour comparer. */
export function empreinteCourte(empreinte: string): string {
  return String(empreinte ?? "").slice(0, 12);
}

/** Montant lisible : groupes de trois chiffres séparés par une espace. */
function montantLisible(n: number): string {
  const v = Math.round(Number.isFinite(n) ? n : 0);
  const signe = v < 0 ? "-" : "";
  return signe + Math.abs(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

/** Libellé d'un écart : « Total actif 27 960 921 → 28 100 000 ». */
export function libelleEcart(e: EcartFigure): string {
  const avant = e.auScellement ? montantLisible(e.avant) : "—";
  const apres = e.maintenant ? montantLisible(e.apres) : "—";
  return `${e.label} ${avant} → ${apres}`;
}
