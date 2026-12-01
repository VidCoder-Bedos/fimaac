/**
 * P107 — Une ligne de tiers porte un tiers, même en démonstration.
 *
 * La démonstration laissait 62 lignes de comptes collectifs (4011, 4111) sans
 * auxiliaire : l'écran « Tiers manquants » s'ouvrait sur un chantier, la
 * balance âgée et le FEC ne pouvaient expliquer aucun de ces mouvements — alors
 * que le produit **refuse** une validation sans tiers (`actions.ts` l. 383).
 * Trois tiers pour 102 écritures, dont aucun client autre que « Société Alpha ».
 *
 * Le correctif n'est pas une reprise à la main de 62 lignes : c'est la règle
 * appliquée aux données — **une ligne collective reçoit le tiers que son
 * libellé nomme**, sur son compte collectif. Ce qui n'est nommé par personne
 * (« Fournisseurs (à ventiler) ») reste sans tiers, et c'est alors un état
 * assumé, visible, à traiter par l'écran qui existe pour ça.
 */
import { collectiveOf, expectedTierType, isThirdPartyAccount } from "./thirdParties";
import type { JournalEntry, ThirdParty } from "./types";

const norm = (s: string) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/**
 * Rattache les tiers aux lignes collectives de la démonstration.
 *
 * Règles, dans cet ordre :
 *   · une ligne déjà rattachée n'est **jamais** modifiée ;
 *   · une ligne à montant nul (contrepartie vide) n'a pas de tiers à porter ;
 *   · le tiers doit être du **même compte collectif** (4011 fournisseur,
 *     4111 client) et son nom doit figurer dans le libellé de la ligne ;
 *   · plusieurs tiers candidats → le nom le plus long l'emporte (le plus
 *     spécifique), puis l'ordre des tiers ; jamais de choix au hasard.
 */
export function attribuerTiersDemo(entries: readonly JournalEntry[], tiers: readonly ThirdParty[]): JournalEntry[] {
  const parCompte = new Map<string, ThirdParty[]>();
  for (const t of tiers) {
    const code = collectiveOf(t.collective) === "" ? "" : t.collective;
    const liste = parCompte.get(code) ?? [];
    liste.push(t);
    parCompte.set(code, liste);
  }
  const candidats = [...parCompte.values()].flat().sort((a, b) => norm(b.name).length - norm(a.name).length);

  return entries.map((entry) => {
    let modifiee = false;
    const lines = entry.lines.map((line) => {
      if (!isThirdPartyAccount(line.accountId)) return line;
      if (line.thirdPartyId) return line;
      if (!line.debit && !line.credit) return line;
      const libelle = norm(`${line.label} ${entry.label}`);
      const type = expectedTierType(line.accountId);
      const trouve = candidats.find(
        (t) => t.collective === line.accountId && t.type === type && libelle.includes(norm(t.name)),
      );
      if (!trouve) return line;
      modifiee = true;
      return { ...line, thirdPartyId: trouve.id };
    });
    return modifiee ? { ...entry, lines } : entry;
  });
}
