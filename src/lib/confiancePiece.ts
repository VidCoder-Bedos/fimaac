// ============================================================================
// FIMAAC — La confiance d'une pièce, c'est son champ le plus faible (P100)
//
// La P93 a appris à dire « lu à moitié » : un champ repéré par un motif faible
// sort en `uncertain`, avec son pourcentage. Mais l'écran ne montrait qu'une
// **moyenne** par pièce — et une moyenne excuse le champ faible. Une pièce dont
// neuf champs sont sûrs et dont la **date** est lue à 50 % affiche « 94 % » :
// l'utilisateur lit un dossier propre là où il y a un risque de date.
//
// Trois règles, donc :
//   · la moyenne reste affichée, mais **jamais seule** ;
//   · le champ le plus faible est **nommé** avec son pourcentage ;
//   · le verdict de la pièce est celui du pire champ, pas celui de la moyenne :
//     un seul `uncertain` suffit à dire « à confirmer ».
//
// P106 — la suite, écrite noir sur blanc dans le registre : « la pondération par
// importance comptable (la date et le montant ne pèsent pas plus que la
// devise) ». Un champ ne coûte pas ce que coûte un autre : un montant faux se
// paie, une devise mal lue se corrige d'un clic. Et une famille décisive
// **absente** (montant, date) n'est pas une confiance basse : c'est une pièce
// qu'on ne peut pas comptabiliser — aucun pourcentage ne comble un champ qui
// n'existe pas.
//
// Ce module est pur : il reçoit la table de lisibilité (celle que l'extracteur
// écrit déjà) et rend ce que l'écran doit dire.
// ============================================================================

import { OCR_FIELD_DEFS } from "./ocr";
import type { Langue } from "./i18n";

type StatutLecture = "read" | "uncertain" | "manual" | "unreadable" | "missing";

/** Ce que l'extracteur a écrit pour un champ (sous-ensemble structurel). */
interface LectureChamp {
  status: StatutLecture | string;
  confidence: number;
}

interface BilanConfiance {
  /** Champs réellement lus (sûrs, manuels ou à confirmer). */
  lus: number;
  /** Dont lus avec un motif faible : valeurs réelles, mais à confirmer. */
  aConfirmer: number;
  /** Champs lus sans réserve. */
  surs: number;
  /** Complétés par un humain : lus, et tracés comme tels. */
  manuels: number;
  /** Zones présentes mais non lisibles. */
  illisibles: number;
  /** Aucune zone correspondante. */
  absents: number;
  /** Moyenne des champs lus, arrondie ; `null` si rien n'est lu. */
  moyenne: number | null;
  /**
   * P106 — moyenne pondérée par ce que coûte chaque champ : la même lecture à
   * 60 % pèse trois fois plus sur un montant que sur une désignation.
   */
  pondere: number | null;
  /** Le champ qui décide : la confiance la plus basse, le plus lourd à égalité. */
  plusFaible: { key: string; label: string; confidence: number } | null;
  /** Poids du champ qui décide (1 à 3) et sa portée, pour dire le coût. */
  plusFaiblePoids: number | null;
  plusFaiblePortee: Portee | null;
  /** P106 — familles décisives dont aucune clé n'a été lue (« le montant »). */
  manque: string[];
  /**
   * Verdict de la pièce : celui du pire champ, jamais celui de la moyenne.
   * `incomplet` (P106) prime : ce n'est plus une question de confiance.
   */
  verdict: "sur" | "a_confirmer" | "illisible" | "vide" | "incomplet";
  /** Phrase prête à afficher, qui nomme toujours le champ le plus faible. */
  phrase: string;
}

/**
 * P106 — ce que coûte une erreur, champ par champ.
 *   · `decisif` (3) : le montant et la date décident de l'écriture — une erreur
 *     ici entre en comptabilité et se paie ;
 *   · `important` (2) : le compte de tiers, la TVA, le numéro — une erreur se
 *     voit au rapprochement, mais se corrige ;
 *   · `accessoire` (1) : la désignation et la devise — une erreur se corrige
 *     d'un clic, la devise étant FCFA par défaut sur ce dossier.
 */
type Portee = "decisif" | "important" | "accessoire";

const POIDS: Record<string, { poids: number; portee: Portee }> = {
  ttc: { poids: 3, portee: "decisif" },
  ht: { poids: 3, portee: "decisif" },
  date: { poids: 3, portee: "decisif" },
  tva: { poids: 2, portee: "important" },
  taux_tva: { poids: 2, portee: "important" },
  fournisseur: { poids: 2, portee: "important" },
  client: { poids: 2, portee: "important" },
  numero: { poids: 2, portee: "important" },
  designation: { poids: 1, portee: "accessoire" },
  devise: { poids: 1, portee: "accessoire" },
};

const poidsDe = (key: string) => POIDS[key]?.poids ?? 2;
const porteeDe = (key: string): Portee => POIDS[key]?.portee ?? "important";

/**
 * Les familles sans lesquelles la pièce ne peut pas être comptabilisée. Le
 * montant est une famille (HT **ou** TTC suffit — une facture porte rarement les
 * deux) ; la date seule. Une famille est manquante quand **aucune** de ses clés
 * n'a été lue : illisible ou absente, cela revient au même pour qui doit saisir.
 */
const FAMILLES_DECISIVES: { id: string; label: string; cles: string[] }[] = [
  { id: "montant", label: "le montant", cles: ["ht", "ttc"] },
  { id: "date", label: "la date", cles: ["date"] },
];

const LABELS = new Map(OCR_FIELD_DEFS.map((d) => [d.key, d.label]));
const LABELS_EN: Record<string, string> = {
  numero: "Document / invoice number", date: "Document date", fournisseur: "Supplier (issuer)",
  client: "Client (recipient)", designation: "Item / description", ht: "Amount before tax",
  tva: "VAT", taux_tva: "VAT rate", ttc: "Amount including tax", devise: "Currency",
};

export const libelleChampOcr = (key: string, langue: Langue = "fr") =>
  (langue === "en" ? LABELS_EN[key] : LABELS.get(key)) || key;

const libelle = (key: string, labels: Record<string, string> | undefined, langue: Langue) =>
  labels?.[key] || libelleChampOcr(key, langue);

/**
 * Bilan de confiance d'une pièce.
 *
 * `moyenne` porte sur les champs **lus** (sûrs, manuels, à confirmer) : les
 * zones illisibles ou absentes ne sont pas des lectures, les compter à 0 %
 * ferait tomber toute pièce partielle à zéro et rendrait le chiffre inutile.
 * Elles sont comptées séparément, pour être dites.
 */
export function bilanConfiance(
  readability: Record<string, LectureChamp> | undefined,
  labels?: Record<string, string>,
  langue: Langue = "fr",
): BilanConfiance {
  const entrees = Object.entries(readability ?? {});
  let surs = 0;
  let manuels = 0;
  let aConfirmer = 0;
  let illisibles = 0;
  let absents = 0;
  let somme = 0;
  let sommePonderee = 0;
  let poidsLus = 0;
  let plusFaible: BilanConfiance["plusFaible"] = null;
  let poidsFaible = 0;
  let porteeFaible: Portee | null = null;
  const lues = new Set<string>();

  for (const [key, lecture] of entrees) {
    const statut = String(lecture?.status ?? "missing");
    const confiance = Number.isFinite(lecture?.confidence) ? Math.round(lecture.confidence) : 0;
    if (statut === "unreadable") { illisibles += 1; continue; }
    if (statut === "missing" || statut === "") { absents += 1; continue; }
    // `read`, `uncertain`, `manual` — et tout statut inconnu porteur d'une valeur.
    const poids = poidsDe(key);
    lues.add(key);
    somme += confiance;
    sommePonderee += confiance * poids;
    poidsLus += poids;
    if (statut === "manual") manuels += 1;
    else if (statut === "uncertain") aConfirmer += 1;
    else surs += 1;
    // P106 — à confiance égale, c'est le champ le plus lourd qui décide : une
    // devise à 60 % et un montant à 60 % ne sont pas le même risque.
    if (!plusFaible || confiance < plusFaible.confidence || (confiance === plusFaible.confidence && poids > poidsFaible)) {
      plusFaible = { key, label: libelle(key, labels, langue), confidence: confiance };
      poidsFaible = poids;
      porteeFaible = porteeDe(key);
    }
  }

  const lus = surs + manuels + aConfirmer;
  const moyenne = lus === 0 ? null : Math.round(somme / lus);
  const pondere = poidsLus === 0 ? null : Math.round(sommePonderee / poidsLus);

  // P106 — ce qui n'a pas été lu du tout, famille décisive par famille décisive.
  const manque = FAMILLES_DECISIVES.filter((f) => !f.cles.some((c) => lues.has(c))).map((f) => langue === "en" ? (f.id === "montant" ? "the amount" : "the date") : f.label);

  const verdict: BilanConfiance["verdict"] =
    lus === 0
      ? (illisibles > 0 ? "illisible" : "vide")
      : manque.length > 0
        ? "incomplet"
        : aConfirmer > 0
          ? "a_confirmer"
          : "sur";

  const PORTEE: Record<Portee, string> = {
    decisif: "champ décisif — une erreur ici entre en comptabilité",
    important: "champ important — une erreur se voit au rapprochement",
    accessoire: "champ accessoire — une erreur se corrige d'un clic",
  };

  let phrase: string;
  if (langue === "en") {
    const portéeEn: Record<Portee, string> = {
      decisif: "critical field — an error here enters the accounts",
      important: "important field — an error shows up during reconciliation",
      accessoire: "secondary field — an error can be corrected with one click",
    };
    const nom = plusFaible
      ? `${plusFaible.label} (${plusFaible.confidence} %)` + (porteeFaible ? ` — ${portéeEn[porteeFaible]}` : "")
      : "a field";
    if (verdict === "vide") {
      phrase = "No fields were read: nothing is suggested or guessed.";
    } else if (verdict === "illisible") {
      phrase = `No readable fields (${illisibles} area(s) present): verify the original and enter the data manually.`;
    } else if (verdict === "incomplet") {
      phrase = `Missing ${manque.join(" and ")}: this is not a matter of confidence; no percentage can replace a missing field. Enter it manually.`;
    } else if (verdict === "a_confirmer") {
      phrase = `${aConfirmer} field(s) to confirm — highest risk: ${nom}. The average (${moyenne} %) does not make up for this field.`;
    } else {
      phrase = `All read fields are without reservation — highest risk: ${plusFaible ? `${plusFaible.label} (${plusFaible.confidence} %)` : "none"}.`;
    }
  } else if (verdict === "vide") {
    phrase = "Aucun champ n'a été lu : rien n'est proposé, rien n'est deviné.";
  } else if (verdict === "illisible") {
    phrase = `Aucun champ lisible (${illisibles} zone(s) présente(s)) : vérifiez l’original et saisissez les données manuellement.`;
  } else if (verdict === "incomplet") {
    // Le point de la P106 : un champ absent n'est pas un champ à 0 %. Le dire
    // comme une confiance basse ferait croire qu'un pourcentage le rachètera.
    phrase = `Il manque ${manque.join(" et ")} : ce n'est pas une question de confiance, aucun pourcentage ne comble un champ absent. Saisissez-le à la main.`;
  } else if (verdict === "a_confirmer") {
    // Le libellé et son pourcentage restent lisibles d'un bloc ; la portée vient
    // après, car elle explique le coût, elle ne qualifie pas la lecture.
    const nom = plusFaible
      ? `${plusFaible.label} (${plusFaible.confidence} %)` + (porteeFaible ? ` — ${PORTEE[porteeFaible]}` : "")
      : "un champ";
    phrase = `${aConfirmer} champ(s) à confirmer — le plus coûteux : ${nom}. La moyenne (${moyenne} %) ne rachète pas ce champ.`;
  } else {
    phrase = `Tous les champs lus le sont sans réserve — le plus coûteux : ${plusFaible ? `${plusFaible.label} (${plusFaible.confidence} %)` : "aucun"}.`;
  }

  return {
    lus, aConfirmer, surs, manuels, illisibles, absents, moyenne, pondere,
    plusFaible, plusFaiblePoids: plusFaible ? poidsFaible : null, plusFaiblePortee: porteeFaible,
    manque, verdict, phrase,
  };
}
