/**
 * P113 — La balance a une adresse, et ses totaux disent sur quoi ils portent.
 *
 * La balance générale est le seul tableau du projet qui affiche **tous** les
 * comptes à la fois (une centaine sur la démo) sans aucun moyen de la réduire :
 * les cartes « Classe 1 … Classe 9 » du haut étaient décoratives, et l'onglet
 * lui-même vit dans l'URL depuis P77 (`?onglet=balance`) — on pouvait donc
 * envoyer « la balance », jamais « la balance de la classe 4 ».
 *
 * Deux choses ici, et une règle :
 *   · **filtrer** par classe (le premier chiffre du code), sans recharger ;
 *   · **les totaux suivent le filtre** : afficher les comptes de la classe 4 avec
 *     les totaux de toutes les classes serait un mensonge de plus. Un total dit
 *     toujours sur quelles lignes il porte, et l'écran le nomme.
 *
 * Une fonction pure par geste, pour que le défaut se mesure sans DOM.
 */

/** Ce qu'une ligne de balance doit porter pour être filtrable et totalisable. */
export interface LigneBalance {
  code: string;
  label: string;
  debit: number;
  credit: number;
  soldeDebit: number;
  soldeCredit: number;
}

/** La classe d'un compte : son premier chiffre (`401` → `4`) ; `""` si le code n'en a pas. */
export function classeDuCompte(code: string): string {
  const premier = (code || "").trim().charAt(0);
  return premier >= "1" && premier <= "9" ? premier : "";
}

/** Les lignes de la classe demandée ; `""` (ou une classe inconnue) ne filtre rien. */
export function filtrerBalance<T extends { code: string }>(lignes: readonly T[], classe: string): T[] {
  const voulue = (classe || "").trim();
  if (!voulue) return [...lignes];
  return lignes.filter((l) => classeDuCompte(l.code) === voulue);
}

/** Les quatre totaux **des lignes qu'on montre** — jamais ceux de la balance entière. */
export function totauxBalance(lignes: readonly LigneBalance[]): {
  debit: number;
  credit: number;
  soldeDebit: number;
  soldeCredit: number;
} {
  return lignes.reduce(
    (t, l) => ({
      debit: t.debit + l.debit,
      credit: t.credit + l.credit,
      soldeDebit: t.soldeDebit + l.soldeDebit,
      soldeCredit: t.soldeCredit + l.soldeCredit,
    }),
    { debit: 0, credit: 0, soldeDebit: 0, soldeCredit: 0 },
  );
}

/**
 * Pourquoi la balance n'affiche rien — en distinguant « aucune donnée » (rien à
 * filtrer, la phrase générique suffit) de « ce filtre ne montre aucun compte
 * mouvementé » (le filtre est nommé, le total hors filtre est donné, et le geste
 * de retrait est proposé). Même règle qu'en P105 et P111.
 */
export function videBalance(
  total: number,
  affichees: number,
  classe: string,
): { titre: string; description: string; reinitialiser: boolean } | null {
  if (affichees > 0) return null;
  const voulue = (classe || "").trim();
  if (!voulue || total === 0) return null;
  return {
    titre: `Aucun compte mouvementé en classe ${voulue}`,
    description: `${total} compte(s) mouvementé(s) existent hors filtre — la balance n'a pas de mouvement dans cette classe.`,
    reinitialiser: true,
  };
}

/**
 * P131 — Le compte qu'on regardait se retrouve dans la balance.
 *
 * Le grand livre s'ouvre depuis la balance (`?compte=401`, P115) ; il n'avait
 * aucun retour. Le retour pose l'adresse de la classe du compte
 * (`?onglet=balance&classe=4`) **et garde `compte=401`** : la balance surligne
 * alors la ligne de ce compte, sans quoi l'aller-retour ferait perdre ce qu'on
 * cherchait au milieu de cent lignes.
 *
 * `compteSurligne` dit seulement ce que l'écran peut honorer : un compte qui
 * n'apparaît pas dans les lignes affichées n'est **pas** surligné (même règle
 * que la sélection de P123, qui ne cochant qu'à vue).
 */
export function compteSurligne(recu: string, codesAffiches: readonly string[]): string {
  const voulu = (recu || "").trim();
  if (!voulu) return "";
  return codesAffiches.includes(voulu) ? voulu : "";
}
