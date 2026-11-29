// ============================================================================
// FIMAAC — L'erreur se dit à l'endroit où elle se corrige (P73)
//
// Audit (§E, point 12) : « empiler les erreurs de formulaire au niveau du
// champ (aujourd'hui une notification globale) ». Le constat est simple :
// la saisie d'écriture validait **quatre** choses et n'en affichait qu'**une**
// — la première rencontrée — dans un bandeau en bas de la modale, après le
// bouton. Corriger revenait à deviner laquelle des quatre lignes était coupable.
//
// Ici : une fonction pure qui rend **toutes** les erreurs de champ, dans
// l'ordre de lecture du formulaire. L'écran les pose sous le champ concerné et
// donne le focus au premier : ce qui est calculé ici est testable sans DOM.
// ============================================================================

export type ChampEcriture = "date" | "journal" | "label" | "lignes";

export interface ErreurChamp {
  champ: ChampEcriture;
  message: string;
}

export interface LigneSaisie {
  accountId: string;
  debit: number;
  credit: number;
}

export interface SaisieEcriture {
  date: string;
  journalId: string;
  label: string;
  lignes: LigneSaisie[];
}

/** Ordre d'affichage — et donc ordre du focus : celui de la lecture, pas du code. */
export const ORDRE_CHAMPS: ChampEcriture[] = ["date", "journal", "label", "lignes"];

/** Une ligne compte si elle a un compte **et** un montant : sinon elle ne compte pas. */
export function ligneUtile(l: LigneSaisie): boolean {
  return Boolean(l.accountId) && (l.debit > 0 || l.credit > 0);
}

/** Toutes les erreurs de champ d'une saisie d'écriture, jamais une seule. */
export function erreursEcriture(saisie: SaisieEcriture): ErreurChamp[] {
  const erreurs: ErreurChamp[] = [];

  if (!saisie.date) erreurs.push({ champ: "date", message: "Saisissez la date de l'écriture." });
  if (!saisie.journalId) erreurs.push({ champ: "journal", message: "Sélectionnez un journal." });
  if (!saisie.label.trim()) {
    erreurs.push({ champ: "label", message: "Saisissez un libellé : c'est lui qu'on relira dans deux ans." });
  }

  const utiles = saisie.lignes.filter(ligneUtile).length;
  if (utiles < 2) {
    erreurs.push({
      champ: "lignes",
      message: `Au moins deux lignes avec un compte et un montant (${utiles} pour l'instant).`,
    });
  }

  return ORDRE_CHAMPS.flatMap((c) => erreurs.filter((e) => e.champ === c));
}
