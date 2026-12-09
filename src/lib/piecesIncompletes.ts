/**
 * P109 — Une pièce incomplète se demande.
 *
 * La P106 a établi qu'une pièce dont le montant ou la date n'a pas été lu est
 * `incomplet`, pas « à confirmer » : aucun pourcentage ne comble un champ
 * absent. L'écran le dit — mais ne permettait rien. Le cabinet avait l'outil de
 * demande de pièces (P29) et le verdict ; il manquait le pont, donc il fallait
 * ressaisir à la main la catégorie, la période, l'échéance et le message.
 *
 * Ici, le verdict **produit la demande** : les champs manquants sont ceux que
 * `bilanConfiance` a nommés, rien n'est deviné, et une seule demande couvre
 * toutes les pièces incomplètes de la vue.
 */
import { bilanConfiance } from "./confiancePiece";
import type { DocumentItem } from "./types";
import type { Langue } from "./i18n";

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

interface PieceIncomplete {
  doc: DocumentItem;
  /** Ce qui manque à la pièce, tel que la P106 le nomme (« le montant »). */
  manque: string[];
}

interface ProjetDeDemande {
  /** Objet de la demande (visible dans l'écran Demandes). */
  objet: string;
  /** Catégorie de pièce demandée, au vocabulaire de l'écran Demandes. */
  categorie: string;
  /** Période réclamée : celle des pièces, pas « aujourd'hui ». */
  periode: string;
  /** Échéance, ISO — sept jours par défaut. */
  echeance: string;
  /** Corps du message : une ligne par pièce, avec ce qui lui manque. */
  corps: string;
  /** Nombre de pièces concernées. */
  nombre: number;
}

/**
 * Les pièces de la vue qui ne peuvent pas être comptabilisées en l'état.
 * Seules les familles décisives comptent (montant, date) : une désignation
 * absente n'empêche pas de poster l'écriture.
 */
export function piecesIncompletes(documents: readonly DocumentItem[]): PieceIncomplete[] {
  return documents
    .filter((d) => d.extraction)
    .map((doc) => ({ doc, bilan: bilanConfiance(doc.extraction!.readability) }))
    // Le verdict `incomplet` de la P106, et lui seul : une pièce entièrement
    // illisible n'est pas une pièce à réclamer au client, c'est un scan que le
    // produit n'a pas su lire (service OCR externe). On ne mélange pas les deux
    // — le client n'a rien à corriger sur un fichier que la machine n'ouvre pas.
    .filter((p) => p.bilan.verdict === "incomplet")
    .map(({ doc, bilan }) => ({ doc, manque: bilan.manque }));
}

/** « 3 pièces — le montant × 2, la date × 1 » : le résumé d'un coup d'œil. */
export function resumeManques(pieces: readonly PieceIncomplete[], langue: Langue = "fr"): string | null {
  if (pieces.length === 0) return null;
  const parFamille = new Map<string, number>();
  for (const p of pieces) for (const m of p.manque) parFamille.set(m, (parFamille.get(m) || 0) + 1);
  const nomsEn: Record<string, string> = { "le montant": "the amount", "la date": "the date" };
  const detail = [...parFamille.entries()].map(([m, n]) => `${langue === "en" ? nomsEn[m] ?? m : m} × ${n}`).join(", ");
  return langue === "en" ? `${pieces.length} document(s) — ${detail}` : `${pieces.length} pièce(s) — ${detail}`;
}

/** Date ISO à `jours` jours, sans dépendre de l'heure locale du poste. */
function dansNJours(jours: number, depuis = new Date()): string {
  const d = new Date(depuis.getTime() + jours * 86_400_000);
  return d.toISOString().slice(0, 10);
}

/**
 * Le projet de demande : ce que l'écran montrera avant de l'envoyer.
 *
 * `null` quand il n'y a rien à demander — on ne fabrique pas une relance vide.
 * La période vient des pièces elles-mêmes : mêler deux mois rendrait la demande
 * inutilisable côté client, donc le mois le plus fréquent est retenu et les
 * pièces des autres mois sont **nommées** dans le corps.
 */
export function projetDeDemande(pieces: readonly PieceIncomplete[], depuis = new Date(), langue: Langue = "fr"): ProjetDeDemande | null {
  if (pieces.length === 0) return null;

  const cle = (d: DocumentItem) => `${d.exercise || "—"}-${String(d.month ?? 0).padStart(2, "0")}`;
  const compte = new Map<string, number>();
  for (const p of pieces) compte.set(cle(p.doc), (compte.get(cle(p.doc)) || 0) + 1);
  const periode = [...compte.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
  const [exercice, mois] = periode.split("-");
  const libellePeriode = mois === "00" ? exercice : langue === "en"
    ? `${new Intl.DateTimeFormat("en-GB", { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2024, Number(mois) - 1, 1)))} ${exercice}`
    : `${MOIS[Number(mois) - 1]} ${exercice}`;

  const nomsEn: Record<string, string> = { "le montant": "the amount", "la date": "the date" };
  const lignes = pieces.map((p) => langue === "en"
    ? `· ${p.doc.name} (${p.doc.folder ? `folder ${p.doc.folder}` : "no folder"}) — missing ${p.manque.map((m) => nomsEn[m] ?? m).join(" and ")}`
    : `· ${p.doc.name} (${p.doc.folder ? `dossier ${p.doc.folder}` : "sans dossier"}) — il manque ${p.manque.join(" et ")}`);
  const corps = langue === "en" ? [
    "Hello,",
    "",
    `To post the documents for ${libellePeriode}, we need the following information:`,
    ...lignes,
    "",
    "These values were not inferred: they must appear on the original document.",
    "Please send us a readable version (or the corresponding amounts and dates).",
  ].join("\n") : [
    `Bonjour,`,
    ``,
    `Pour comptabiliser les pièces de ${libellePeriode}, il nous manque les éléments suivants :`,
    ...lignes,
    ``,
    `Ces valeurs n'ont pas été déduites : elles doivent figurer sur la pièce d'origine.`,
    `Merci de nous transmettre une version lisible (ou les montants et dates correspondants).`,
  ].join("\n");

  return {
    objet: langue === "en" ? `Missing document information — ${libellePeriode} (${pieces.length})` : `Compléments de pièces — ${libellePeriode} (${pieces.length})`,
    categorie: "achats",
    periode: libellePeriode,
    echeance: dansNJours(7, depuis),
    corps,
    nombre: pieces.length,
  };
}
