/** Présentation des contrôles FEC connus : l'export et les diagnostics source restent intacts. */
import type { Langue } from "./i18n";

type Controle = { id: string; label: string; detail: string; level: string };
const LABELS: Record<string, [string, string]> = {
  perimetre: ["Périmètre : écritures validées uniquement", "Scope: validated entries only"],
  format: ["Format des montants (point décimal, 2 décimales)", "Amount format (decimal point, 2 decimal places)"],
  devise: ["Devise renseignée", "Currency provided"],
  equilibre: ["Σ débit = Σ crédit sur le fichier", "Σ debit = Σ credit in the file"],
  ecritures: ["Chaque écriture est équilibrée", "Each entry balances"],
  numerotation: ["Numérotation continue par journal", "Continuous numbering per journal"],
  doublons: ["Numéros de pièce uniques", "Unique document numbers"],
  periode: ["Période couverte", "Period covered"],
  auxiliaires: ["Auxiliaires sur les comptes de tiers", "Subsidiary accounts for third parties"],
  validDate: ["Date de validation", "Validation date"],
  lettrage: ["Lettrage et date de lettrage", "Matching and matching date"],
};
const EXACT: Record<string, string> = {
  "Aucun séparateur de milliers, aucun espace : lisible par un outil de contrôle.": "No thousands separator or spaces: readable by checking software.",
  "Idevise = XOF sur chaque ligne ; aucun montant en devise étrangère n'est transporté.": "Idevise = XOF on every line; no foreign currency amount is carried.",
  "Toutes les écritures exportées le sont.": "All exported entries balance.",
  "Aucun doublon détecté.": "No duplicates detected.",
  "Fichier vide : aucune écriture validée.": "Empty file: no validated entries.",
  "Aucune ligne de compte de tiers (40x/41x) dans le périmètre.": "No third-party account lines (40x/41x) in scope.",
  "Aucune écriture validée dans le périmètre : rien à dater.": "No validated entries in scope: nothing to date.",
  "Aucune ligne lettrée dans le périmètre : rien à dater.": "No matched lines in scope: nothing to date.",
};

function detailFec(detail: string): string {
  if (Object.prototype.hasOwnProperty.call(EXACT, detail)) return EXACT[detail];
  let m: RegExpMatchArray | null;
  if ((m = detail.match(/^(\d+) écriture\(s\) validée\(s\) exportée\(s\), (\d+) brouillon\(s\) exclu\(s\)\.$/))) return `${m[1]} validated entry/entries exported, ${m[2]} draft(s) excluded.`;
  if ((m = detail.match(/^Équilibre exact : (-?\d+\.\d{2})\.$/))) return `Exact balance: ${m[1]}.`;
  if ((m = detail.match(/^Écart de (-?\d+\.\d{2}) : le fichier n'est pas déposable\.$/))) return `Difference of ${m[1]}: the file is not fit for filing.`;
  if ((m = detail.match(/^(\d+) écriture\(s\) déséquilibrée\(s\) : ([\s\S]*)\.$/))) return `${m[1]} unbalanced entry/entries: ${m[2]}.`;
  if ((m = detail.match(/^(\d+) journal\(aux\) renuméroté\(s\) en séquence 1\.\.n, dans l'ordre chronologique\.$/))) return `${m[1]} journal(s) renumbered in sequence 1..n, in chronological order.`;
  if ((m = detail.match(/^Doublons : ([\s\S]*) \(numérotation « count \+ 1 » : voir registre\)\.$/))) return `Duplicates: ${m[1]} (numbering “count + 1”: see register).`;
  if ((m = detail.match(/^Du (\d*) au (\d*) \(exercice non filtré : l'export couvre tout l'historique validé de l'entreprise\)\.$/))) return `From ${m[1]} to ${m[2]} (financial year not filtered: the export covers the company's entire validated history).`;
  if ((m = detail.match(/^(\d+\/\d+) ligne\(s\) de tiers portent un code auxiliaire(?: ; (\d+) sans tiers identifié — à compléter dans Comptabilité › Tiers › Tiers manquants)?\.$/))) return `${m[1]} third-party line(s) have a subsidiary code${m[2] ? `; ${m[2]} without an identified third party — complete in Accounting › Third parties › Missing third parties` : ""}.`;
  if ((m = detail.match(/^(\d+\/\d+) écriture\(s\) portent une date de validation tracée(?: ; (\d+) sans trace \(historique importé\) : la colonne reste vide plutôt que d'exporter la date de dernière modification)?\.$/))) return `${m[1]} entry/entries have a recorded validation date${m[2] ? `; ${m[2]} without a trace (imported history): the column remains blank rather than exporting the last modification date` : ""}.`;
  if ((m = detail.match(/^(\d+) ligne\(s\) lettrée\(s\) ; (\d+) datée\(s\) \((\d+) par la trace de leur propre ligne, (\d+) par un code de lettrage unique\)( — chaque ligne lettrée porte sa date de lettrage\.|, (\d+) sans date \(code réutilisé ou historique(?: : ([\s\S]*))?\) — le code est exporté, la date reste vide\.)$/))) {
    const prefix = `${m[1]} matched line(s); ${m[2]} dated (${m[3]} from the line's own trace, ${m[4]} from a unique matching code)`;
    return m[6] ? `${prefix}, ${m[6]} without a date (reused code or historical data${m[7] ? `: ${m[7]}` : ""}) — the code is exported, the date remains blank.` : `${prefix} — each matched line has its matching date.`;
  }
  return detail;
}

/** Translate only exact known labels; unknown controls and details are left intact. */
export function presentationControleFec<T extends Controle>(control: T, langue: Langue = "fr"): T {
  if (langue !== "en" || !Object.prototype.hasOwnProperty.call(LABELS, control.id)) return control;
  const [fr, en] = LABELS[control.id];
  if (control.label !== fr) return control;
  return { ...control, label: en, detail: detailFec(control.detail) };
}
