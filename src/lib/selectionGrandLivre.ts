/**
 * P146 — Le grand livre se coche, mais son solde ne se découpe pas.
 *
 * Dernier tableau de Comptabilité sans sélection, après le journal (P96), la
 * balance (P123), les tiers (P139) et le plan comptable (P142). Le grand livre a
 * pourtant une colonne que personne d'autre n'a : **le solde courant**. C'est
 * elle qui interdit de recopier ici les lots des autres écrans, et deux règles
 * en découlent, écrites ici :
 *
 *   1. **une sélection ne filtre jamais le grand livre** : les totaux, le solde
 *      final et l'export du compte restent ceux du compte entier. Si cocher trois
 *      lignes changeait le solde affiché, le grand livre mentirait ;
 *   2. **l'export d'une sélection n'emporte pas de solde** : trois lignes prises
 *      au milieu d'un compte n'ont pas de solde qui veuille dire quelque chose.
 *      Il emporte en revanche **le numéro d'écriture** de chaque ligne, puisque
 *      c'est ce qui permet de retrouver la pièce.
 *
 * Une écriture peut apparaître deux fois dans un grand livre mono-compte (une
 * contre-passation porte deux lignes sur le même compte) : la sélection porte
 * donc sur la **ligne**, et le résumé compte les écritures distinctes pour le
 * dire.
 */

/** Une ligne de grand livre, réduite à ce qu'un export de sélection a besoin d'en savoir. */
interface LigneGrandLivreCochee {
  id: string;
  /** Écriture qui porte la ligne (deux lignes peuvent partager la même). */
  entryId: string;
  date: string;
  numero: string;
  label: string;
  debit: number;
  credit: number;
}

interface ResumeSelectionGrandLivre {
  /** Lignes cochées en tout (y compris hors de la vue ou de la période). */
  total: number;
  /** Lignes cochées **affichées** : ce que l'export emportera. */
  affiches: number;
  /** Écritures distinctes parmi les lignes exportables. */
  ecritures: number;
  debit: number;
  credit: number;
  /** Bornes de dates de ce qui part, `null` si rien ne part. */
  du: string | null;
  au: string | null;
}

/**
 * Ce que la sélection pèse : deux comptages (cochés / affichés), les écritures
 * distinctes, les deux totaux **des lignes affichées** et leurs bornes de dates.
 * Jamais un solde : voir l'en-tête du module.
 */
export function resumeSelectionGrandLivre(
  selection: ReadonlySet<string>,
  lignes: readonly LigneGrandLivreCochee[],
  idsAffiches: readonly string[],
): ResumeSelectionGrandLivre {
  const visibles = new Set(idsAffiches.filter((id) => selection.has(id)));
  const resume: ResumeSelectionGrandLivre = {
    total: selection.size,
    affiches: visibles.size,
    ecritures: 0,
    debit: 0,
    credit: 0,
    du: null,
    au: null,
  };
  const ecritures = new Set<string>();
  for (const l of lignes) {
    if (!visibles.has(l.id)) continue;
    ecritures.add(l.entryId);
    resume.debit += l.debit;
    resume.credit += l.credit;
    if (resume.du === null || l.date < resume.du) resume.du = l.date;
    if (resume.au === null || l.date > resume.au) resume.au = l.date;
  }
  resume.ecritures = ecritures.size;
  return resume;
}

const ENTETE_GRAND_LIVRE = ["Date", "N° écriture", "Libellé", "Débit", "Crédit"];
const cellule = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;

/**
 * Le contenu CSV d'une sélection de lignes, dans l'ordre du grand livre.
 * Cinq colonnes, **sans solde** — et l'en-tête seul si rien n'est sélectionné.
 */
export function csvGrandLivreCoches(lignes: readonly LigneGrandLivreCochee[]): string {
  const lignesCsv = [ENTETE_GRAND_LIVRE.map(cellule).join(";")];
  for (const l of lignes) {
    lignesCsv.push([l.date, l.numero, l.label, l.debit, l.credit].map(cellule).join(";"));
  }
  return lignesCsv.join("\n");
}

/**
 * P159 — cocher une écriture d'un clic.
 *
 * Le grand livre affiche **une ligne par mouvement** : une écriture de trois
 * lignes sur le même compte demandait trois clics pour être cochée en entier, et
 * rien ne disait qu'on avait oublié la troisième. Les lignes d'une écriture
 * restent des lignes (la sélection porte sur la ligne, voir l'en-tête), mais le
 * geste qui les coche ensemble se fait au niveau de l'écriture.
 */

/** Les lignes d'une écriture, dans l'ordre du grand livre. */
export function lignesDeLEcriture(lignes: readonly LigneGrandLivreCochee[], entryId: string): string[] {
  return lignes.filter((l) => l.entryId === entryId).map((l) => l.id);
}

type EtatEcriture = "toutes" | "partielle" | "aucune";

/** Ce que l'écriture porte déjà dans la sélection : entière, partielle, absente. */
export function etatEcriture(selection: ReadonlySet<string>, idsEcriture: readonly string[]): EtatEcriture {
  const cochees = idsEcriture.filter((id) => selection.has(id)).length;
  if (cochees === 0) return "aucune";
  return cochees === idsEcriture.length ? "toutes" : "partielle";
}

/**
 * Coche ou décoche **toute l'écriture** : si elle est entièrement cochée, on la
 * retire ; sinon on la complète (une écriture partielle se termine, elle ne
 * s'efface pas d'un clic — sinon le geste effacerait du travail).
 */
export function basculerEcriture(selection: ReadonlySet<string>, idsEcriture: readonly string[]): Set<string> {
  const suivante = new Set(selection);
  if (etatEcriture(selection, idsEcriture) === "toutes") {
    for (const id of idsEcriture) suivante.delete(id);
  } else {
    for (const id of idsEcriture) suivante.add(id);
  }
  return suivante;
}

/** Ce que le bouton d'écriture annonce : le nombre de lignes et ce qu'il fera. */
export function libelleBoutonEcriture(selection: ReadonlySet<string>, idsEcriture: readonly string[]): string {
  const n = idsEcriture.length;
  const lignes = `${n} ligne${n > 1 ? "s" : ""}`;
  switch (etatEcriture(selection, idsEcriture)) {
    case "toutes": return `Décocher l'écriture entière (${lignes})`;
    case "partielle": return `Compléter l'écriture (${lignes})`;
    default: return `Cocher l'écriture entière (${lignes})`;
  }
}

/** Ce que la barre écrit : deux phrases, jamais un solde. */
export function phraseSelectionGrandLivre(resume: ResumeSelectionGrandLivre): string {
  if (resume.total === 0) return "";
  const parties = [
    `${resume.total} ligne${resume.total > 1 ? "s" : ""} cochée${resume.total > 1 ? "s" : ""}`,
  ];
  if (resume.affiches !== resume.total) parties.push(`${resume.affiches} affichée(s) seulement`);
  if (resume.ecritures > 0) parties.push(`${resume.ecritures} écriture${resume.ecritures > 1 ? "s" : ""}`);
  return parties.join(" · ");
}
