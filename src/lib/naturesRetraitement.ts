/**
 * P136 — Une nature sans compte ne se calcule pas : elle se déclare.
 *
 * Dette laissée ouverte depuis la P61 : « les **charges non justifiées** n'ont
 * aucun compte dédié ». C'est vrai, et ce n'est pas un oubli de plan comptable :
 * une charge non justifiée n'est pas un compte, c'est une **qualification** —
 * une dépense qui existe au 6xx et dont la pièce manque. Aucune balance ne peut
 * la désigner ; seule une personne peut la déclarer.
 *
 * D'où deux origines, nommées ici une fois pour toutes :
 *   · `compte`   — la nature se lit dans la balance (pénalités 647x, dons…),
 *                  elle est **proposée** (voir `taxSuggestions.ts`) ;
 *   · `declaree` — la nature n'a pas de compte ; elle se **déclare**, et elle
 *                  exige alors la référence qui dit ce qui manque. Sans cette
 *                  référence, « charge non justifiée » n'est qu'une affirmation.
 */
interface NatureRetraitement {
  id: string;
  label: string;
  type: "reintegration" | "deduction";
  origine: "compte" | "declaree";
  /** Comptes examinés — vide pour une nature déclarée, par définition. */
  prefixes: string[];
  rationale: string;
  /** Référence proposée par défaut (vide quand elle doit être écrite). */
  reference: string;
  /** La référence est-elle obligatoire pour déclarer cette nature ? */
  referenceRequise: boolean;
}

export const NATURES_RETRAITEMENT: NatureRetraitement[] = [
  {
    id: "penalites",
    label: "Pénalités et amendes fiscales — non déductibles",
    type: "reintegration",
    origine: "compte",
    prefixes: ["647"],
    rationale: "Les pénalités et amendes fiscales ne concourent pas à la formation du résultat imposable.",
    reference: "Comptes 647x",
    referenceRequise: false,
  },
  {
    id: "dons",
    label: "Dons et mécénat — à justifier pour être déductibles",
    type: "reintegration",
    origine: "compte",
    prefixes: ["6582", "6583", "835"],
    rationale: "Un don n'est déductible que dans les conditions et limites prévues, justificatifs à l'appui.",
    reference: "Comptes 6582/6583/835",
    referenceRequise: false,
  },
  {
    id: "jetons",
    label: "Jetons de présence et rémunérations d'administrateurs",
    type: "reintegration",
    origine: "compte",
    prefixes: ["6581"],
    rationale: "Les rémunérations d'administrateurs sont déductibles dans la limite fixée par l'assemblée ; l'excédent ne l'est pas.",
    reference: "Compte 6581",
    referenceRequise: false,
  },
  {
    id: "charges-non-justifiees",
    label: "Charges non justifiées — pièce manquante",
    type: "reintegration",
    origine: "declaree",
    prefixes: [],
    rationale:
      "Une charge dont la pièce justificative manque n'est pas déductible. Elle n'a pas de compte propre : elle se déclare, en nommant la pièce absente.",
    reference: "",
    referenceRequise: true,
  },
];

/** La nature demandée, ou `undefined` — l'appelant ne devine jamais un libellé. */
export function natureRetraitement(id: string): NatureRetraitement | undefined {
  return NATURES_RETRAITEMENT.find((n) => n.id === id);
}

interface DeclarationRetraitement {
  natureId: string;
  label: string;
  montant: number;
  reference: string;
}

/**
 * Une déclaration est-elle utilisable ? Trois refus nommés : nature inconnue,
 * montant non positif, référence manquante là où elle est exigée.
 */
export function validerDeclaration(d: DeclarationRetraitement): { ok: boolean; error?: string } {
  const nature = natureRetraitement(d.natureId);
  if (!nature) return { ok: false, error: "Nature de retraitement inconnue." };
  if (!d.label.trim()) return { ok: false, error: "Un libellé est requis : « charges non justifiées » ne dit pas lesquelles." };
  if (!(d.montant > 0)) return { ok: false, error: "Le montant doit être strictement positif." };
  if (nature.referenceRequise && !d.reference.trim()) {
    return {
      ok: false,
      error: "Référence requise : nommez la pièce manquante ou l'exercice concerné, sinon la charge n'est pas « non justifiée », elle est seulement affirmée.",
    };
  }
  return { ok: true };
}
