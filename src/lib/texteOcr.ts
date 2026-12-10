/** Présentation des diagnostics OCR connus, sans modifier les données stockées.
 * Une chaîne inconnue est conservée, jamais traduite par approximation. */
import type { Langue } from "./i18n";
import { OCR_FIELD_DEFS } from "./ocr";
import { libelleChampOcr } from "./confiancePiece";

const NOTES_EN: Record<string, string> = {
  "Lu depuis le CSV": "Read from CSV",
  "Ligne du total coupée par le scan": "The total row is cut off in the scan",
  "Image scannée — lecture indisponible dans le navigateur": "Scanned image — reading unavailable in the browser",
  "Image scannée — lecture automatique indisponible dans le navigateur. Complétez manuellement ou connectez un service OCR.": "Scanned image — automatic reading is unavailable in the browser. Complete manually or connect an OCR service.",
  "Classeur illisible (formules partagées ou fichier protégé).": "Unreadable workbook (shared formulas or protected file).",
  "PDF sans couche texte lisible (scan ou flux compressé). Aucune valeur déduite.": "PDF without a readable text layer (scan or compressed stream). No value inferred.",
  "Format binaire non exploitable dans le navigateur.": "Binary format cannot be processed in the browser.",
  "Fichier source indisponible": "Source file unavailable",
  "Saisi manuellement": "Entered manually",
  "Les images scannées nécessitent un service OCR externe.": "Scanned images require an external OCR service.",
  "Les images scannées nécessitent un service OCR externe (backend/README.md §7 — job document.ocr).": "Scanned images require an external OCR service (backend/README.md §7 — document.ocr job).",
  "Aucune valeur n'a été déduite.": "No value was inferred.",
  "Aucune valeur n'a été déduite : complétez les champs manuellement.": "No value was inferred: complete the fields manually.",
  "La ligne du total est coupée : aucun montant n'a été deviné.": "The total row is cut off: no amount was guessed.",
  "Classeur lisible mais aucun motif de pièce reconnu (n°, date, TVA, TTC…).": "Workbook is readable but no document pattern was recognised (number, date, VAT, total…).",
  "PDF compressé ou scanné — l'extraction de texte a échoué. Complétez manuellement.": "Compressed or scanned PDF — text extraction failed. Complete manually.",
  "Texte extrait mais aucun motif de pièce reconnu.": "Text extracted but no document pattern was recognised.",
  "Fichier texte lisible mais aucun motif de pièce reconnu.": "Text file is readable but no document pattern was recognised.",
  "Pièce introuvable.": "Document not found.",
  "Fichier source indisponible en mémoire (session rechargée). Re-téléversez la pièce pour l'analyser.": "Source file unavailable in memory (session reloaded). Upload the document again to analyse it.",
  "Fichier source indisponible.": "Source file unavailable.",
};

export function texteOcr(texte: string, langue: Langue = "fr"): string {
  // Anciens diagnostics conservés dans les données : mise à jour d'affichage seulement.
  if (texte === "Les images scannées nécessitent un service OCR externe." || texte === "Les images scannées nécessitent un service OCR externe (backend/README.md §7 — job document.ocr)." || texte === "Image scannée — lecture automatique indisponible dans le navigateur. Complétez manuellement ou connectez un service OCR.") {
    return langue === "en" ? "Structured extraction is unavailable for this image. Try local reading in the document preview and verify the result." : "Extraction de champs indisponible pour cette image. Essayez la lecture locale depuis l’aperçu et vérifiez le résultat.";
  }
  if (langue !== "en") return texte;
  if (Object.prototype.hasOwnProperty.call(NOTES_EN, texte)) return NOTES_EN[texte];
  let m: RegExpMatchArray | null;
  if ((m = texte.match(/^Motif « ([\s\S]*) »$/))) return `Pattern “${m[1]}”`;
  if ((m = texte.match(/^Date non reconnue : « ([\s\S]*) » — à saisir manuellement\.$/))) return `Unrecognised date: “${m[1]}” — enter manually.`;
  if ((m = texte.match(/^Date incomplète : « ([\s\S]*) » donne le mois et l'année \(([^)]+)\) mais pas le quantième — à saisir manuellement\.$/))) return `Incomplete date: “${m[1]}” gives the month and year (${m[2]}) but not the day — enter manually.`;
  if ((m = texte.match(/^Feuille « ([\s\S]*) » tronquée à 300 lignes\.$/))) return `Sheet “${m[1]}” truncated to 300 rows.`;
  if ((m = texte.match(/^Classeur illisible : ([\s\S]*)$/))) return `Unreadable workbook: ${m[1]}`;
  if ((m = texte.match(/^Format « ([\s\S]*) » non lu\. Complétez manuellement\.$/))) return `Format “${m[1]}” not read. Complete manually.`;
  for (const def of OCR_FIELD_DEFS) {
    const prefix = `${def.label} : `;
    if (!texte.startsWith(prefix)) continue;
    const label = libelleChampOcr(def.key, langue);
    const reste = texte.slice(prefix.length);
    if ((m = reste.match(/^lu avec une confiance faible \((\d+) %\) — à confirmer\.$/))) return `${label}: read with low confidence (${m[1]} %) — confirmation required.`;
    if ((m = reste.match(/^valeur présente mais non reconnue \(« ([\s\S]*) »\) — à saisir manuellement\.$/))) return `${label}: value present but not recognised (“${m[1]}”) — enter manually.`;
  }
  return texte;
}
