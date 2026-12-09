/** Présentation des textes calculés des états : aucune donnée moteur n'est modifiée. */
import { texteur, type Cle, type Langue } from "./i18n";

const RATIOS: Record<string, [Cle, Cle]> = {
  marge: ["etats.ratioMarge", "etats.ratioMargeDesc"],
  charges: ["etats.ratioCharges", "etats.ratioChargesDesc"],
  rentabilite: ["etats.ratioRent", "etats.ratioRentDesc"],
  delaiCli: ["etats.ratioCli", "etats.ratioCliDesc"],
  delaiFourn: ["etats.ratioFourn", "etats.ratioFournDesc"],
  liquidite: ["etats.ratioLiq", "etats.ratioLiqDesc"],
};

export function presentationRatioEtats<T extends { key: string; label: string; desc: string; value: string }>(ratio: T, langue: Langue = "fr"): T {
  if (langue !== "en" || !Object.prototype.hasOwnProperty.call(RATIOS, ratio.key)) return ratio;
  const [label, desc] = RATIOS[ratio.key];
  const tr = texteur(langue);
  return { ...ratio, label: tr(label), desc: tr(desc), value: ratio.value.replace(/^(-?\d+) j$/, "$1 days") };
}

interface ManqueEtats { message: string; cta: string; step: { id: string; hint: string } }

/** Traduction stricte des prérequis attendus ; une formulation inconnue reste intacte. */
export function presentationManqueEtats<T extends ManqueEtats>(manque: T, langue: Langue = "fr"): T {
  if (langue !== "en") return manque;
  const { id, hint } = manque.step;
  let detail: string | undefined;
  let cta: string | undefined;
  if (id === "entreprise" && manque.cta === "Créer ou compléter l'entreprise") {
    const match = hint.match(/^NIF manquant pour ([\s\S]+)$/);
    if (match) detail = `missing NIF for ${match[1]}`;
    else if (hint === "Aucune entreprise") detail = "no company";
    cta = "Create or complete the company";
  } else if (id === "exercice" && manque.cta === "Ouvrir l'exercice") {
    const match = hint.match(/^(\d+) exercice\(s\), tous clôturés$/);
    if (match) detail = `${match[1]} financial year(s), all closed`;
    else if (hint === "Aucun exercice ouvert") detail = "no open financial year";
    cta = "Open the financial year";
  } else if (id === "ecritures" && manque.cta === "Saisir ou importer les écritures" && hint === "Aucune écriture") {
    detail = "no entries";
    cta = "Enter or import entries";
  }
  const titles: Record<string, string> = { entreprise: "company", exercice: "financial year", ecritures: "entries" };
  if (!detail || !cta || !Object.prototype.hasOwnProperty.call(titles, id)) return manque;
  return { ...manque, message: `For the annual accounts, first complete: ${titles[id]} — ${detail}.`, cta };
}
