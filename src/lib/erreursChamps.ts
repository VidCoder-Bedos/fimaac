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

import { isThirdPartyAccount } from "./thirdParties";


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

// ============================================================================
// P74 — descendre d'un cran : la ligne a son erreur, pas seulement le tableau
//
// La P73 savait dire « au moins deux lignes valables (1 pour l'instant) » au
// niveau du tableau. Restait à dire **laquelle** : sur six lignes saisies, un
// compteur ne désigne personne. Ici chaque ligne fautive porte son message et
// son numéro de ligne (1-based, comme l'utilisateur les compte).
// ============================================================================

export type ChampLigne = "compte" | "tiers" | "montant";

export interface ErreurLigne {
  /** Numéro affiché, à partir de 1. */
  ligne: number;
  champ: ChampLigne;
  message: string;
}

export interface LigneSaisieBrute {
  accountId: string;
  /** Tiers rattaché à la ligne (obligatoire sur un compte 40x/41x). */
  tierId?: string;
  /** Ce que la personne a tapé (avant lecture du montant). */
  debitTexte: string;
  creditTexte: string;
  debit: number;
  credit: number;
}

const RANGS: Record<ChampLigne, number> = { compte: 0, tiers: 1, montant: 2 };
const rangChamp = (c: ChampLigne): number => RANGS[c];

/** Une ligne où quelque chose a été saisi — une ligne vierge n'a pas d'erreur. */
export function ligneRenseignee(l: LigneSaisieBrute): boolean {
  return Boolean(l.accountId || l.debitTexte.trim() || l.creditTexte.trim());
}

/**
 * Toutes les erreurs de ligne, dans l'ordre des lignes puis compte → montant.
 *
 * Les règles sont celles du produit, pas des préférences :
 *   · un montant sans compte ne peut pas être imputé ;
 *   · un compte sans montant ne produit rien ;
 *   · une ligne porte **soit** un débit, **soit** un crédit (le sens est donné
 *     par la colonne, jamais par un signe) ;
 *   · un montant négatif n'a pas de sens ici ;
 *   · un montant illisible est signalé comme tel, pas arrondi à zéro.
 */
export function erreursLignes(lignes: LigneSaisieBrute[]): ErreurLigne[] {
  const erreurs: ErreurLigne[] = [];

  lignes.forEach((l, index) => {
    if (!ligneRenseignee(l)) return;
    const numero = index + 1;
    const debitSaisi = l.debitTexte.trim() !== "";
    const creditSaisi = l.creditTexte.trim() !== "";
    const montantPresent = debitSaisi || creditSaisi;

    if (montantPresent && !l.accountId) {
      erreurs.push({ ligne: numero, champ: "compte", message: `Ligne ${numero} : un montant sans compte ne peut pas être imputé.` });
    }
    if (l.accountId && !montantPresent) {
      erreurs.push({ ligne: numero, champ: "montant", message: `Ligne ${numero} : ce compte n'a ni débit ni crédit.` });
    }
    if (l.debit < 0 || l.credit < 0) {
      erreurs.push({
        ligne: numero,
        champ: "montant",
        message: `Ligne ${numero} : un montant négatif n'a pas de sens — le sens est donné par la colonne (débit ou crédit).`,
      });
    }
    if (l.debitTexte.trim() !== "" && l.debit === 0) {
      erreurs.push({ ligne: numero, champ: "montant", message: `Ligne ${numero} : le débit « ${l.debitTexte} » n'est pas un montant lisible.` });
    }
    if (l.creditTexte.trim() !== "" && l.credit === 0) {
      erreurs.push({ ligne: numero, champ: "montant", message: `Ligne ${numero} : le crédit « ${l.creditTexte} » n'est pas un montant lisible.` });
    }
    if (l.debit > 0 && l.credit > 0) {
      erreurs.push({ ligne: numero, champ: "montant", message: `Ligne ${numero} : une ligne porte soit un débit, soit un crédit — pas les deux.` });
    }
  });

  return erreurs.sort((a, b) => a.ligne - b.ligne || rangChamp(a.champ) - rangChamp(b.champ));
}

// ============================================================================
// P75 — Le tiers ne se choisit pas, et ne se tait pas
//
// Mesure : le sélecteur de tiers de la saisie d'écriture était conditionné à
// `accountId === "401" || "411"`, alors que le plan du dossier porte **4011** et
// **4111**. Il ne s'affichait donc jamais : 62 lignes de la démonstration sont
// des comptes de tiers sans auxiliaire (`missingThirdPartyLines`), et l'écran
// qui devait permettre de les rattacher ne le permettait pas.
//
// Une ligne de tiers sans tiers n'est pas refusée ici : elle est **signalée**.
// Refuser bloquerait la correction d'écritures anciennes, et le FEC le dit déjà
// (« 62 lignes de tiers sans auxiliaire »). Un avertissement se dit, un refus se
// justifie — celui-ci ne se justifie pas.
// ============================================================================

/**
 * Avertissements de ligne : ce qui n'empêche pas d'enregistrer mais que le
 * dossier reprochera plus tard (contrôle FEC, balance auxiliaire incomplète).
 */
export function avertissementsLignes(lignes: LigneSaisieBrute[]): ErreurLigne[] {
  const sortie: ErreurLigne[] = [];

  lignes.forEach((l, index) => {
    if (!ligneRenseignee(l)) return;
    const montantPresent = l.debitTexte.trim() !== "" || l.creditTexte.trim() !== "";
    if (!montantPresent) return;
    if (!isThirdPartyAccount(l.accountId)) return;
    if ((l.tierId ?? "").trim()) return;

    const numero = index + 1;
    sortie.push({
      ligne: numero,
      champ: "tiers",
      message: `Ligne ${numero} : ${l.accountId} est un compte de tiers — sans auxiliaire, cette ligne manquera à la balance auxiliaire et le FEC la signalera.`,
    });
  });

  return sortie;
}
