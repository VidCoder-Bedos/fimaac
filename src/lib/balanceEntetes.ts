// ============================================================================
// FIMAAC — Les en-têtes d'une balance : une seule détection (P72)
//
// Constat : deux détecteurs se partageaient les en-têtes d'une balance, et ils
// ne reconnaissaient pas le même vocabulaire. Mesuré sur la même ligne
// d'en-têtes :
//   · « Compte · Libellé · Montant » : `balanceImport` lit la colonne signée,
//     `balance6` ne reconnaît **aucun** en-tête et retombe sur une disposition
//     positionnelle (SD 2, SC 3, SD N-1 4, SC N-1 5) — une colonne lue comme
//     quatre ;
//   · « Account · Name · Debit · Credit » : `balanceImport` comprend l'anglais,
//     `balance6` non (il retombe encore sur la position) ;
//   · « Balance » seul : même histoire.
//
// Ici : une seule lecture d'en-tête, un vocabulaire réuni (français, anglais,
// abréviations SD/SC), et une **période** par colonne (N, N-1) — parce qu'une
// colonne « Débit N-1 » lue comme l'exercice courant est un chiffre faux, pas
// une nuance. Les deux lecteurs projettent ensuite cette lecture, chacun sur sa
// forme : cinq colonnes pour `balanceImport`, huit pour `balance6`.
//
// Cette lecture ne devine rien : une colonne non reconnue reste `-1`.
// ============================================================================

/**
 * P89 — la période d'une colonne, lue AVANT sa catégorie.
 *
 * `n2` et `autre` ne sont pas des périodes qu'on importe : le dossier ne
 * modélise que l'exercice courant et le précédent. Elles existent pour être
 * **écartées** — avant la P89, tout ce qui n'était pas N-1 valait N, et un
 * exercice de plus dans le fichier devenait le chiffre de l'année.
 */
type PeriodeColonne = "n" | "n1" | "n2" | "autre";

export interface EntetesBalance {
  code: number;
  label: number;
  /** Mouvements de la période (débit / crédit). */
  mouvementDebitN: number;
  mouvementCreditN: number;
  mouvementDebitN1: number;
  mouvementCreditN1: number;
  /** Soldes par côté (solde débiteur / solde créditeur). */
  soldeDebitN: number;
  soldeCreditN: number;
  soldeDebitN1: number;
  soldeCreditN1: number;
  /** Colonne de solde **signée** (« Montant », « Balance », « Solde »). */
  soldeSigneN: number;
  soldeSigneN1: number;
  /**
   * P89 — colonnes de montants d'un exercice **antérieur à N-1** (N-2, N-3…).
   * Elles sont reconnues pour être écartées : jamais affectées à N ni à N-1.
   */
  ignorees: number[];
  /** Nombre de colonnes de montants reconnues : juge de crédibilité d'un en-tête. */
  montants: number;
}

/** Créneaux numériques d'un en-tête (le seul index qu'une colonne puisse prendre). */
type CreneauMontant =
  | "mouvementDebitN" | "mouvementCreditN" | "mouvementDebitN1" | "mouvementCreditN1"
  | "soldeDebitN" | "soldeCreditN" | "soldeDebitN1" | "soldeCreditN1"
  | "soldeSigneN" | "soldeSigneN1";

const ENTETES_VIDES: EntetesBalance = {
  code: -1, label: -1,
  mouvementDebitN: -1, mouvementCreditN: -1, mouvementDebitN1: -1, mouvementCreditN1: -1,
  soldeDebitN: -1, soldeCreditN: -1, soldeDebitN1: -1, soldeCreditN1: -1,
  soldeSigneN: -1, soldeSigneN1: -1,
  ignorees: [],
  montants: 0,
};

/** Normalise un intitulé de colonne : sans accents, sans ponctuation, minuscule. */
export function normalizeHeader(value: unknown): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

const CODES = new Set([
  "code", "codecompte", "compte", "comptes", "comptegeneral", "ncompte", "nocompte",
  "numerocompte", "numcompte", "numero", "numerodecompte", "num", "n", "no",
  "account", "accountcode", "codification",
]);

const LIBELLES = new Set([
  "libelle", "libellecompte", "libelles", "intitule", "intitulecompte", "designation",
  "nom", "nomcompte", "name", "accountname", "label", "description",
]);

const SIGNE = /^(solde|montant|balance|net|soldegeneral|soldeperiodique|soldecomptable)$/;

/**
 * La période d'une colonne ; « sans marque » vaut N (une balance d'un exercice
 * n'écrit pas « N »). N-2 et au-delà sont nommées pour être écartées.
 */
function periodeDe(h: string): PeriodeColonne {
  if (/(n1|nmoins1|exerciceprecedent|exerciceanterieur|anterieur|precedent|precedente|passe)/.test(h)) return "n1";
  // N-2 écrit « n2 », « nmoins2 », « avant-dernier exercice ».
  if (/(n2|nmoins2|avantdernier)/.test(h)) return "n2";
  // N-3 et au-delà : nommées, jamais modélisées.
  if (/n[3-9]/.test(h)) return "autre";
  return "n";
}

/**
 * Lit une ligne d'en-têtes. Rend `null` si elle ne contient ni colonne de compte
 * ni colonne de libellé : ce n'est pas une ligne d'en-têtes, c'est une donnée.
 */
export function detecterEntetesBalance(ligne: unknown[]): EntetesBalance | null {
  // Le tableau `ignorees` doit être neuf à chaque lecture (le spread partagerait
  // la même référence et ferait fuir les colonnes d'un fichier à l'autre).
  const e: EntetesBalance = { ...ENTETES_VIDES, ignorees: [] };
  for (let i = 0; i < (ligne || []).length; i++) {
    const h = normalizeHeader(ligne[i]);
    if (!h) continue;

    if (e.code < 0 && CODES.has(h)) { e.code = i; continue; }
    if (e.label < 0 && LIBELLES.has(h)) { e.label = i; continue; }

    const debit = /debit|debiteur/.test(h);
    const credit = /credit|crediteur/.test(h);
    const abregeDebit = /^sd/.test(h);
    const abregeCredit = /^sc/.test(h);

    // P89 — la période est jugée **avant** la catégorie. Une colonne d'un
    // exercice antérieur à N-1 est consignée et écartée : elle ne prendra ni le
    // créneau de N, ni celui de N-1, ni celui des mouvements.
    const periode = periodeDe(h);
    if (periode === "n2" || periode === "autre") {
      e.ignorees.push(i);
      e.montants++;
      continue;
    }
    const coteN = periode === "n1" ? "N1" : "N";

    // Solde par côté : « Solde débiteur », « SD N », « Crédit solde ».
    if ((debit || credit || abregeDebit || abregeCredit) && /solde|debiteur|crediteur|^s[dc]/.test(h)) {
      const coteDebit = debit || abregeDebit;
      const cle = `${coteDebit ? "soldeDebit" : "soldeCredit"}${coteN}` as CreneauMontant;
      // Créneau déjà pris : la colonne reste écartée, elle ne glisse pas vers
      // les mouvements (c'était le chemin par lequel N-2 devenait N).
      if (e[cle] < 0) e[cle] = i;
      e.montants++;
      continue;
    }

    // Mouvement de la période : « Débit », « Mouvement crédit », « Cumul débit ».
    if (debit || credit) {
      const cle = `${debit ? "mouvementDebit" : "mouvementCredit"}${coteN}` as CreneauMontant;
      if (e[cle] < 0) e[cle] = i;
      e.montants++;
      continue;
    }

    // Solde signé : « Montant », « Balance », « Solde ».
    if (SIGNE.test(h) || /^solde/.test(h) || /^montant/.test(h)) {
      const cle: CreneauMontant = coteN === "N1" ? "soldeSigneN1" : "soldeSigneN";
      if (e[cle] < 0) e[cle] = i;
      e.montants++;
      continue;
    }
  }
  if (e.code < 0 && e.label < 0) return null;
  return e;
}

/** Cherche la ligne d'en-têtes dans les quinze premières lignes d'une grille. */
export function chercherEntetesBalance(
  grille: unknown[][],
  accepter: (e: EntetesBalance) => boolean = () => true,
): { index: number; entetes: EntetesBalance } | null {
  for (let r = 0; r < Math.min(grille.length, 15); r++) {
    const e = detecterEntetesBalance(grille[r] || []);
    if (e && accepter(e)) return { index: r, entetes: e };
  }
  return null;
}
