// ============================================================================
// FIMAAC — La mémoire des groupes d'onglets
//
// P108 avait donné aux groupes une mémoire : cliquer « Génération » rouvre
// l'onglet où l'on travaillait (règles pures dans `ongletsGroupes.ts`). Mais
// cette mémoire vivait dans un `useState` : elle **mourait au démontage**.
// Aller aux Notes, revenir par le menu, et le groupe repartait du premier
// onglet — le clic économisé était reperdu.
//
// Ici la mémoire devient ce que P108 dit qu'elle est : une **préférence de
// session**, pas une adresse. Elle s'écrit dans le stockage de session (elle
// survit au rechargement et au changement d'écran, pas à la fermeture de
// l'onglet du navigateur) et ne touche jamais l'URL — l'onglet actif, lui, reste
// dans l'adresse (P77).
// ============================================================================

/** Mémoire : identifiant de groupe → identifiant du dernier onglet visité. */
type MemoireOnglets = Record<string, string>;

/** Le peu de stockage dont on a besoin — injectable, donc testable sans navigateur. */
interface Stockage {
  getItem(cle: string): string | null;
  setItem(cle: string, valeur: string): void;
}

/**
 * La clé de la mémoire d'un écran.
 *
 * Elle est déduite des **groupes** que l'écran déclare : deux écrans aux mêmes
 * groupes partagent leur mémoire (c'est le même sous-niveau), et un écran qui
 * change de groupes obtient une nouvelle clé au lieu d'hériter d'onglets qui ne
 * le concernent plus.
 */
export function cleMemoireOnglets(groupes: readonly { id: string }[]): string {
  return `fimaac_onglets_${groupes.map((g) => g.id).join("|")}`;
}

function stockageParDefaut(): Stockage | null {
  try {
    // `sessionStorage` : la préférence suit l'onglet du navigateur, comme P108 le dit.
    return typeof sessionStorage === "undefined" ? null : sessionStorage;
  } catch {
    // Stockage refusé (navigation privée verrouillée) : on se passe de mémoire.
    return null;
  }
}

/**
 * Lit la mémoire d'un écran. Tout ce qui n'est pas lisible est **ignoré**, pas
 * deviné : une entrée dont la valeur n'est pas une chaîne ne désigne aucun
 * onglet, et une clé de prototype n'est pas une donnée.
 */
export function lireMemoireOnglets(cle: string, stockage: Stockage | null = stockageParDefaut()): MemoireOnglets {
  if (!stockage) return {};
  let brut: string | null = null;
  try {
    brut = stockage.getItem(cle);
  } catch {
    return {};
  }
  if (!brut) return {};
  let parse: unknown;
  try {
    parse = JSON.parse(brut);
  } catch {
    return {};
  }
  if (!parse || typeof parse !== "object" || Array.isArray(parse)) return {};
  const out: MemoireOnglets = {};
  for (const [groupe, onglet] of Object.entries(parse as Record<string, unknown>)) {
    if (groupe === "__proto__" || groupe === "constructor" || groupe === "prototype") continue;
    if (typeof onglet !== "string" || onglet === "") continue;
    out[groupe] = onglet;
  }
  return out;
}

/**
 * Écrit la mémoire d'un écran.
 *
 * Une préférence qui ne peut pas s'enregistrer (quota, stockage refusé) ne doit
 * pas casser l'écran : l'onglet change quand même, seule la mémoire est perdue.
 */
export function ecrireMemoireOnglets(cle: string, memoire: MemoireOnglets, stockage: Stockage | null = stockageParDefaut()): boolean {
  if (!stockage) return false;
  try {
    stockage.setItem(cle, JSON.stringify(memoire));
    return true;
  } catch {
    return false;
  }
}
