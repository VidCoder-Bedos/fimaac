/**
 * P147 — Une sélection publiée dit ce qu'elle est.
 *
 * La P97 publiait la sélection du journal pour la palette ⌘K, et la palette en
 * déduisait deux commandes : « valider » et « rejeter ». Tant que seule la
 * balance (P123), les tiers (P139), le plan comptable (P142) et le grand livre
 * (P146) n'étaient pas publiés, la question ne se posait pas. Elle se pose dès
 * qu'on les publie : leurs identifiants sont des **codes de compte**, des **id de
 * fiche** ou des **id de ligne**, et « valider » appellerait `setEntryStatus` sur
 * un code de compte.
 *
 * D'où la règle : **une sélection publiée dit sa nature**, et la palette ne
 * propose que les lots que cette nature autorise.
 *
 *   · `ecritures` → valider, rejeter, effacer (journal — les seules lignes qui
 *     portent un état à changer) ;
 *   · `comptes`, `tiers`, `lignes` → **effacer seulement** : le lot honnête de
 *     ces écrans est un export, et un export part de l'écran qui voit les
 *     lignes, pas d'une palette qui ne connaît que des identifiants.
 */

export type NatureSelection = "ecritures" | "comptes" | "tiers" | "lignes";

/** Les commandes de lot qu'une nature autorise. */
type ActionSelection = "valider" | "rejeter" | "effacer";

/** Un nom de nature a un genre : « une ligne », « un compte ». */
const FEMININ: Record<NatureSelection, boolean> = { ecritures: true, comptes: false, tiers: false, lignes: true };

const NOMBRE: Record<NatureSelection, [string, string]> = {
  ecritures: ["écriture", "écritures"],
  comptes: ["compte", "comptes"],
  tiers: ["tiers", "tiers"],
  lignes: ["ligne", "lignes"],
};

/** « 3 comptes » / « 1 écriture » — le nom de ce qui est coché, au pluriel juste. */
function nommerSelection(nature: NatureSelection, n: number): string {
  const [un, plusieurs] = NOMBRE[nature];
  return `${n} ${n > 1 ? plusieurs : un}`;
}

/**
 * Ce que la palette a le droit de proposer. `peutValider` vient du rôle : sans
 * la permission, même le journal n'offre pas valider/rejeter. « Effacer » est
 * toujours offert — une sélection qu'on ne peut pas vider est un piège.
 */
export function actionsOffertes(nature: NatureSelection, n: number, peutValider: boolean): ActionSelection[] {
  if (n <= 0) return [];
  return nature === "ecritures" && peutValider ? ["valider", "rejeter", "effacer"] : ["effacer"];
}

/** Ce que la palette écrit sous la commande : la nature, et où le lot se traite. */
export function libelleSelection(nature: NatureSelection, n: number): string {
  if (n <= 0) return "";
  const nom = nommerSelection(nature, n);
  // Accord réel : « 2 lignes sélectionnées », « 1 compte sélectionné ».
  const accord = `${FEMININ[nature] ? "e" : ""}${n > 1 ? "s" : ""}`;
  if (nature === "ecritures") return `${nom} sélectionné${accord} (journal)`;
  return `${nom} sélectionné${accord}, export à faire depuis l'écran`;
}
