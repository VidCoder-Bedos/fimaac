import type { Langue } from "./i18n";

/** Présentation uniquement : les motifs inconnus restent lisibles et intacts. */
export function texteMotifAudit(motif: string | null, langue: Langue = "fr"): string | null {
  if (langue !== "en" || motif === null) return motif;
  const sequence = /^numéro de séquence inattendu \((-?\d+) au lieu de (-?\d+)\) — entrée insérée ou supprimée$/.exec(motif);
  if (sequence) return `unexpected sequence number (${sequence[1]} instead of ${sequence[2]}) — entry inserted or deleted`;
  if (motif === "maillon précédent incohérent — entrée insérée, retirée ou déplacée") return "previous link does not match — entry inserted, removed or moved";
  if (motif === "empreinte différente du contenu — l'entrée a été modifiée après écriture") return "hash differs from content — entry modified after writing";
  return motif;
}
