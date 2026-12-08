// ============================================================================
// FIMAAC — P186 : un délettrage peut retirer un montant, pas tout le code
//
// La P150 a appris à **lettrer** un montant partiel : une facture de 100 000
// réglée par 60 000 se lettre de 60 000, le reste reste ouvert. Le geste inverse
// n'existait pas : `unletterLines` retire le code de **toutes** ses lignes, en
// entier. Un règlement ramené de 60 000 à 40 000 obligeait donc à délettrer tout
// le code puis à relettrer — et le journal perdait la nuance.
//
// Ici : retirer un montant précis d'une ligne lettrée, et dire ce qui reste.
// Aucune fonction de ce module n'écrit en base.
// ============================================================================
import { montantLettre } from "./lettragePartiel";
import { messageRefus } from "./refusAction";

interface LigneLettree {
  debit?: number;
  credit?: number;
  letter?: string | null;
  letteredAmount?: number | null;
}

interface VerdictDelettragePartiel {
  ok: boolean;
  error?: string;
  /** Montant encore lettré après le retrait (0 = la ligne redevient ouverte). */
  restant?: number;
  /** Vrai quand le retrait emporte tout le lettrage de la ligne. */
  retireTout?: boolean;
}

/**
 * Le verdict d'un retrait partiel, calculé sans écrire.
 *
 * Un montant nul, négatif, plus grand que ce qui est lettré, ou une ligne qui
 * n'est pas lettrée : autant de refus nommés. Un montant égal au montant lettré
 * n'est pas refusé — c'est un délettrage total, et il le dit.
 */
export function verdictDelettragePartiel(ligne: LigneLettree, montant: number): VerdictDelettragePartiel {
  if (!ligne.letter) return { ok: false, error: messageRefus("DELETTRAGE_LIGNE_NON_LETTREE") };
  const lettre = montantLettre(ligne);
  if (!Number.isFinite(montant) || montant <= 0) {
    return { ok: false, error: messageRefus("DELETTRAGE_MONTANT_NON_POSITIF", { montant: String(montant) }) };
  }
  const retire = Math.round(montant);
  if (retire > lettre) {
    return { ok: false, error: messageRefus("DELETTRAGE_TROP_RETIRE", { retire, lettre }) };
  }
  return { ok: true, restant: lettre - retire, retireTout: retire === lettre };
}

/** Ce que le journal écrit : le montant retiré, ce qui reste, et le code. */
export function phraseDelettragePartiel(code: string, retire: number, restant: number): string {
  if (restant <= 0) return `lettrage ${code} : ${Math.round(retire)} FCFA retirés — la ligne redevient ouverte`;
  return `lettrage ${code} : ${Math.round(retire)} FCFA retirés, ${Math.round(restant)} FCFA restent lettrés`;
}
