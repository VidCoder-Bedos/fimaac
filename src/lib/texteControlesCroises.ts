/** Traduction de présentation des contrôles croisés connus : aucune valeur n'est modifiée. */
import type { Langue } from "./i18n";
const NOMS: Record<string, string> = {
  "Balance": "Trial balance", "TVA": "VAT", "Paie ↔ Comptabilité": "Payroll ↔ Accounting",
  "CNSS ↔ Paie": "CNSS ↔ Payroll", "CNSS déclarée ↔ calculée": "CNSS reported ↔ calculated",
  "Banque": "Bank", "Immobilisations": "Fixed assets",
};
function detailConnu(module: string, detail: string): string {
  let m: RegExpMatchArray | null;
  if (module === "Balance" && (m = detail.match(/^Σ Débit = ([\s\S]+) · Σ Crédit = ([\s\S]+)$/))) return `Σ Debit = ${m[1]} · Σ Credit = ${m[2]}`;
  if (module === "Paie ↔ Comptabilité" && (m = detail.match(/^Compta \(classe 66\): ([\s\S]+) · Paie: ([\s\S]+)$/))) return `Accounting (class 66): ${m[1]} · Payroll: ${m[2]}`;
  if (module === "CNSS ↔ Paie" && (m = detail.match(/^CNSS compta \(431\): ([\s\S]+) · CNSS calculée \(([^)]+)%\): ([\s\S]+)$/))) return `CNSS accounting (431): ${m[1]} · CNSS calculated (${m[2]}%): ${m[3]}`;
  if (module === "CNSS déclarée ↔ calculée" && (m = detail.match(/^Déclarée: ([\s\S]+) · Calculée: ([\s\S]+)$/))) return `Reported: ${m[1]} · Calculated: ${m[2]}`;
  if (module === "Banque" && (m = detail.match(/^(\d+) transaction\(s\) non rapprochée\(s\) sur (\d+)$/))) return `${m[1]} unreconciled transaction(s) out of ${m[2]}`;
  if (module === "Immobilisations" && (m = detail.match(/^(\d+) immobilisation\(s\) · Brut: ([\s\S]+) · Amort: ([\s\S]+)$/))) return `${m[1]} fixed asset(s) · Gross: ${m[2]} · Depreciation: ${m[3]}`;
  if (module === "TVA") {
    if (detail === "TVA collectée négative — vérifiez les imputations au compte 443.") return "Negative VAT collected — check allocations to account 443.";
    if ((m = detail.match(/^Écart de ([\s\S]+) FCFA entre le CA comptable et le CA TVA théorique\.$/))) return `Difference of ${m[1]} FCFA between accounting revenue and theoretical VAT revenue.`;
    if ((m = detail.match(/^Crédit de TVA de ([\s\S]+) FCFA — reportable\.$/))) return `VAT credit of ${m[1]} FCFA — carried forward.`;
  }
  return detail;
}
export function presentationControleCroise<T extends { moduleName: string; detail: string }>(c: T, langue: Langue = "fr"): T {
  if (langue !== "en" || !Object.prototype.hasOwnProperty.call(NOMS, c.moduleName)) return c;
  return { ...c, moduleName: NOMS[c.moduleName], detail: detailConnu(c.moduleName, c.detail) };
}
