/**
 * P130 — Un dossier sans écriture n'a pas de score.
 *
 * P120 avait neutralisé l'**affichage** (le compteur « Conformes » exclut un
 * dossier vide, la carte le dit), mais la **formule** était restée la même :
 * 60 % cohérence + 30 % normatif + 10 % anomalies. Sur un dossier vide, les
 * contrôles C1…C9 passent sur le vide (0 écart), le plan normatif aussi, et le
 * score vaut donc 100 — un nombre qui existe, qui remonte dans la moyenne du
 * portefeuille, et qui ne mesure rien.
 *
 * Règle de ce lot : **le score d'un dossier sans écriture est « aucun »**, pas
 * zéro et pas cent. Il ne tire pas la moyenne vers le haut, il n'apparaît pas
 * dans un badge, et l'écran écrit « — » là où il n'y a rien à évaluer.
 */

/** La part « anomalies » du score : 100 sans anomalie, −12 par anomalie ouverte (interne). */
function scoreAnomalies(anomalies: number): number {
  return anomalies > 0 ? Math.max(0, 100 - anomalies * 12) : 100;
}

interface PartsScore {
  /** Écritures du dossier : sans elles, aucun contrôle n'a de sens. */
  ecritures: number;
  /** Score des contrôles C1…C9, sur 100. */
  coherence: number;
  /** Score du plan normatif, sur 100. */
  normative: number;
  /** Anomalies de conformité ouvertes. */
  anomalies: number;
}

/**
 * Le score global d'un dossier — ou `null` quand il n'y a **rien à évaluer**.
 * La pondération 60/30/10 est inchangée pour un dossier qui a des écritures.
 */
export function scoreConformite(parts: PartsScore): number | null {
  if (parts.ecritures <= 0) return null;
  return Math.round(parts.coherence * 0.6 + parts.normative * 0.3 + scoreAnomalies(parts.anomalies) * 0.1);
}

/** La moyenne des dossiers **évalués** ; `null` si aucun ne l'est. */
export function scoreMoyen(scores: readonly (number | null)[]): number | null {
  const evalues = scores.filter((s): s is number => s !== null);
  if (evalues.length === 0) return null;
  return Math.round(evalues.reduce((t, s) => t + s, 0) / evalues.length);
}

/** Ce que l'écran écrit : un pourcentage, ou le tiret de ce qui n'existe pas. */
export function libelleScore(score: number | null): string {
  return score === null ? "—" : `${score}%`;
}
