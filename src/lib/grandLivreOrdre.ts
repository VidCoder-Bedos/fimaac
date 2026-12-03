/**
 * P128 — Le grand livre se lit dans l'ordre du journal, et il porte son solde.
 *
 * Défaut mesuré : `ledgerForAccount` recopiait les lignes du compte **dans
 * l'ordre où l'écran lui donnait les écritures**, c'est-à-dire du plus récent au
 * plus ancien (les écritures de l'onglet sont triées par date décroissante). Un
 * grand livre se lisait donc à l'envers : la première ligne était la dernière
 * opération, et rien ne le disait. Il n'y avait ni date, ni numéro d'écriture —
 * le numéro était collé au libellé, à la main — ni, surtout, ce qui fait d'un
 * grand livre un grand livre : **le solde courant après chaque mouvement**.
 *
 * Trois règles ici, pures :
 *   · **chronologique** : date croissante, puis numéro d'écriture — l'ordre du
 *     journal, pas celui de l'écran ;
 *   · **stable** : à date et numéro égaux, l'ordre d'origine est conservé ;
 *   · **solde courant** : chaque ligne porte le solde du compte *après* elle,
 *     signé à la manière comptable (positif = débiteur).
 *
 * Conséquence assumée : l'ordre n'est plus un réglage. Trier un grand livre par
 * montant ferait mentir son solde courant ; l'ordre chronologique est la règle.
 *
 * P144 — chaque mouvement porte aussi l'**écriture** qui le contient : c'est
 * elle que la touche Entrée ouvre depuis la ligne, comme dans le journal.
 */
import type { JournalEntry } from "./types";

export interface MouvementGrandLivre {
  id: string;
  /** Écriture qui porte le mouvement : c'est elle qu'« Entrée » ouvre (P144). */
  entryId: string;
  /** Date de l'écriture portée par le mouvement. */
  date: string;
  /** Numéro de l'écriture, tel qu'il est écrit dans le journal. */
  numero: string;
  label: string;
  debit: number;
  credit: number;
  /** Solde du compte après ce mouvement : positif = débiteur. */
  solde: number;
}

/** Les mouvements d'un compte, dans l'ordre du journal, solde courant compris. */
export function mouvementsDuCompte(entries: readonly JournalEntry[], accountCode: string): MouvementGrandLivre[] {
  if (!accountCode) return [];
  const lignes: { mouvement: Omit<MouvementGrandLivre, "solde">; rang: number }[] = [];
  let rang = 0;
  for (const e of entries) {
    if (e.status !== "validated") continue;
    for (const l of e.lines) {
      if (l.accountId !== accountCode) continue;
      lignes.push({
        mouvement: { id: l.id, entryId: e.id, date: e.date, numero: e.number, label: l.label, debit: l.debit, credit: l.credit },
        rang: rang++,
      });
    }
  }
  lignes.sort((a, b) => {
    const parDate = (a.mouvement.date || "").localeCompare(b.mouvement.date || "");
    if (parDate !== 0) return parDate;
    const parNumero = (a.mouvement.numero || "").localeCompare(b.mouvement.numero || "", "fr", { numeric: true });
    return parNumero !== 0 ? parNumero : a.rang - b.rang;
  });
  let solde = 0;
  return lignes.map(({ mouvement }) => {
    solde += mouvement.debit - mouvement.credit;
    return { ...mouvement, solde };
  });
}

/** Le solde du compte après le dernier mouvement (0 si le compte n'a rien). */
export function soldeGrandLivre(mouvements: readonly MouvementGrandLivre[]): number {
  return mouvements.length === 0 ? 0 : mouvements[mouvements.length - 1].solde;
}

/** Le sens du solde, en clair : c'est ce que l'écran affiche à côté du montant. */
export function sensSolde(solde: number): "debiteur" | "crediteur" | "nul" {
  if (solde > 0) return "debiteur";
  if (solde < 0) return "crediteur";
  return "nul";
}

const ENTETE_GRAND_LIVRE = ["Date", "N°", "Libellé", "Débit", "Crédit", "Solde", "Sens"];
const cellule = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;

/**
 * P129 — Le grand livre s'exporte tel qu'il se lit.
 *
 * Un export qui réordonnerait les lignes, oublierait le solde courant ou
 * arrondirait le sens du solde ne serait plus le grand livre : il serait une
 * seconde vérité. Ici, l'ordre reçu est conservé, le solde part **signé** (comme
 * dans le calcul) et le sens part en clair (`D`, `C`, `—`) pour la lecture
 * humaine — le fichier se relit dans les deux.
 */
export function csvGrandLivre(mouvements: readonly MouvementGrandLivre[]): string {
  const entete = ENTETE_GRAND_LIVRE.map(cellule).join(";");
  const corps = mouvements.map((m) =>
    [m.date, m.numero, m.label, m.debit, m.credit, m.solde, sensSolde(m.solde) === "nul" ? "—" : sensSolde(m.solde) === "debiteur" ? "D" : "C"]
      .map(cellule)
      .join(";"),
  );
  return [entete, ...corps].join("\n");
}
