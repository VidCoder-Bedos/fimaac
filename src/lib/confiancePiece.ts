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
// Ce module est pur : il reçoit la table de lisibilité (celle que l'extracteur
// écrit déjà) et rend ce que l'écran doit dire.
// ============================================================================

import { OCR_FIELD_DEFS } from "./ocr";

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
  /** Le champ qui décide : la confiance la plus basse parmi les champs lus. */
  plusFaible: { key: string; label: string; confidence: number } | null;
  /** Verdict de la pièce : celui du pire champ, jamais celui de la moyenne. */
  verdict: "sur" | "a_confirmer" | "illisible" | "vide";
  /** Phrase prête à afficher, qui nomme toujours le champ le plus faible. */
  phrase: string;
}

const LABELS = new Map(OCR_FIELD_DEFS.map((d) => [d.key, d.label]));

const libelle = (key: string, labels?: Record<string, string>) => labels?.[key] || LABELS.get(key) || key;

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
): BilanConfiance {
  const entrees = Object.entries(readability ?? {});
  let surs = 0;
  let manuels = 0;
  let aConfirmer = 0;
  let illisibles = 0;
  let absents = 0;
  let somme = 0;
  let plusFaible: BilanConfiance["plusFaible"] = null;

  for (const [key, lecture] of entrees) {
    const statut = String(lecture?.status ?? "missing");
    const confiance = Number.isFinite(lecture?.confidence) ? Math.round(lecture.confidence) : 0;
    if (statut === "unreadable") { illisibles += 1; continue; }
    if (statut === "missing" || statut === "") { absents += 1; continue; }
    // `read`, `uncertain`, `manual` — et tout statut inconnu porteur d'une valeur.
    somme += confiance;
    if (statut === "manual") manuels += 1;
    else if (statut === "uncertain") aConfirmer += 1;
    else surs += 1;
    if (!plusFaible || confiance < plusFaible.confidence) {
      plusFaible = { key, label: libelle(key, labels), confidence: confiance };
    }
  }

  const lus = surs + manuels + aConfirmer;
  const moyenne = lus === 0 ? null : Math.round(somme / lus);

  const verdict: BilanConfiance["verdict"] =
    lus === 0 ? (illisibles > 0 ? "illisible" : "vide") : aConfirmer > 0 ? "a_confirmer" : "sur";

  let phrase: string;
  if (verdict === "vide") {
    phrase = "Aucun champ n'a été lu : rien n'est proposé, rien n'est deviné.";
  } else if (verdict === "illisible") {
    phrase = `Aucun champ lisible (${illisibles} zone(s) présente(s)) : un service OCR externe est nécessaire.`;
  } else if (verdict === "a_confirmer") {
    const nom = plusFaible ? `${plusFaible.label} (${plusFaible.confidence} %)` : "un champ";
    phrase = `${aConfirmer} champ(s) à confirmer — le plus faible : ${nom}. La moyenne (${moyenne} %) ne rachète pas ce champ.`;
  } else {
    phrase = `Tous les champs lus le sont sans réserve — le plus faible : ${plusFaible ? `${plusFaible.label} (${plusFaible.confidence} %)` : "aucun"}.`;
  }

  return { lus, aConfirmer, surs, manuels, illisibles, absents, moyenne, plusFaible, verdict, phrase };
}
