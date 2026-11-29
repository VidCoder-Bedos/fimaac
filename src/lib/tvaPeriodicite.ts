// ============================================================================
// FIMAAC — Périodicité TVA : une recommandation mesurée, jamais une bascule
//
// La périodicité est une donnée du dossier (P48) et le calendrier la suit (P49).
// Rien, en revanche, ne signalait qu'un dossier pouvait avoir **la mauvaise**
// périodicité : un contribuable qui dépasse le seuil de la trimestrialité
// continue de déposer quatre fois par an, sans que le produit le remarque.
//
// Décision : on ne bascule jamais tout seul. On compare le chiffre d'affaires de
// l'exercice au seuil, on dit l'écart, et on laisse l'humain agir — le seuil
// lui-même est **paramétrable et non vérifié** : c'est une source OTR, pas une
// donnée à inventer.
// ============================================================================

export type PeriodiciteTva = "mensuelle" | "trimestrielle";

/**
 * Seuil de CA au-delà duquel la périodicité trimestrielle doit être re-vérifiée.
 * Valeur **de travail** (non vérifiée) : à confirmer sur le CGI / auprès de
 * l'OTR avant de la considérer comme opposable.
 */
export const SEUIL_TRIMESTRIEL_DEFAUT = 50_000_000;

export interface RecommandationPeriodicite {
  periodiciteActuelle: PeriodiciteTva;
  caAnnuel: number;
  seuil: number;
  /** Aucune question à poser : la périodicité en place tient. */
  conforme: boolean;
  /** Écart signé au seuil (CA − seuil). */
  ecartAuSeuil: number;
  message: string;
  /** Action proposée — jamais exécutée par cette fonction. */
  action: "passer_mensuelle" | "verifier_trimestrielle" | null;
}

/**
 * Compare la périodicité du dossier au seuil de CA.
 *
 * - trimestrielle **au-dessus** du seuil → passer en mensuelle (action ferme) ;
 * - mensuelle **sous** le seuil → la trimestrialité est peut-être ouverte, mais
 *   c'est une décision du cabinet : on la signale sans la qualifier d'erreur ;
 * - tout le reste → conforme, et aucune phrase affichée.
 */
export function recommanderPeriodiciteTva(input: {
  periodicite: PeriodiciteTva;
  caAnnuel: number;
  seuil?: number;
}): RecommandationPeriodicite {
  const seuil = Math.max(0, Math.round(input.seuil ?? SEUIL_TRIMESTRIEL_DEFAUT));
  const ca = Math.round(input.caAnnuel);
  const ecartAuSeuil = ca - seuil;
  const base = { periodiciteActuelle: input.periodicite, caAnnuel: ca, seuil, ecartAuSeuil };

  if (input.periodicite === "trimestrielle" && ca > seuil) {
    return {
      ...base,
      conforme: false,
      action: "passer_mensuelle",
      message: `Le chiffre d'affaires de l'exercice (${ca} FCFA) dépasse le seuil de la trimestrialité (${seuil} FCFA, à confirmer) : dépôt mensuel à envisager.`,
    };
  }
  if (input.periodicite === "mensuelle" && ca <= seuil) {
    return {
      ...base,
      conforme: true,
      action: "verifier_trimestrielle",
      message: `Le chiffre d'affaires (${ca} FCFA) reste sous le seuil (${seuil} FCFA, à confirmer) : la trimestrialité est peut-être ouverte — décision à prendre avec le dossier.`,
    };
  }
  return {
    ...base,
    conforme: true,
    action: null,
    message: input.periodicite === "trimestrielle"
      ? `Périodicité trimestrielle cohérente : ${ca} FCFA de chiffre d'affaires, sous le seuil de ${seuil} FCFA.`
      : `Périodicité mensuelle cohérente : ${ca} FCFA de chiffre d'affaires, au-dessus du seuil de ${seuil} FCFA.`,
  };
}
