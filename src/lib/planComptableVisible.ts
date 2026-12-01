/**
 * P126 — Ce que le clavier parcourt, c'est ce qui est affiché.
 *
 * Le plan comptable range ses comptes en huit classes repliables et se filtre
 * par une recherche. Un parcours au clavier qui suivrait la liste *complète*
 * enverrait le focus dans une ligne repliée — donc invisible : la ligne
 * changerait, l'écran non.
 *
 * D'où cette fonction pure : elle rend **exactement l'ordre affiché**, classes 1
 * à 8 puis code croissant, restreint à la classe ouverte, ou à toutes lorsque la
 * recherche est active (chercher ouvre ce qu'on cherche, sinon on ne trouverait
 * rien dans une classe repliée).
 */
import type { Account } from "./types";

export function comptesAffiches(accounts: Account[], classeOuverte: number | null, q: string): Account[] {
  const terme = q.trim().toLowerCase();
  const retenus = terme
    ? accounts.filter((a) => a.code.includes(terme) || a.label.toLowerCase().includes(terme))
    : classeOuverte === null
      ? []
      : accounts.filter((a) => a.classNumber === classeOuverte);
  return [...retenus].sort((a, b) => a.classNumber - b.classNumber || a.code.localeCompare(b.code));
}
