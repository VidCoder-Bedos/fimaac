// ============================================================================
// FIMAAC — En-tête de tableau triable (P30, extrait en composant partagé en P33)
//
// L'état du tri est porté par `aria-sort` — donc annoncé par les lecteurs
// d'écran — et par une flèche visible. L'en-tête est un vrai bouton : il se
// rejoint au clavier comme n'importe quel contrôle, et réagit à Entrée comme à
// Espace. Trois états : croissant, décroissant, puis retour à l'ordre d'origine.
// ============================================================================
import { ariaSort, toggleSort, type SortState } from "../lib/tableSort";
import { langueDuDossier, texteur } from "../lib/i18n";

export function SortableTh({ label, sortKey, state, onToggle, align = "left" }: {
  label: string;
  sortKey: string;
  state: SortState;
  onToggle: (next: SortState) => void;
  align?: "left" | "right";
}) {
  const active = state?.key === sortKey;
  const tr = texteur(langueDuDossier());
  const direction = ariaSort(state, sortKey);
  return (
    <th scope="col" aria-sort={direction} className={`px-3 py-2 ${align === "right" ? "text-right" : ""}`}>
      <button
        type="button"
        onClick={() => onToggle(toggleSort(state, sortKey))}
        className={`inline-flex items-center gap-1 rounded font-semibold uppercase tracking-wide transition hover:text-slate-700 ${active ? "text-slate-800" : "text-slate-500"}`}
        title={direction === "ascending" ? tr("commun.tri.croissant") : direction === "descending" ? tr("commun.tri.decroissant") : tr("commun.tri.colonne")}
      >
        {label}
        <span aria-hidden className={active ? "text-indigo-600" : "text-slate-500"}>{direction === "ascending" ? "▲" : direction === "descending" ? "▼" : "↕"}</span>
      </button>
    </th>
  );
}
