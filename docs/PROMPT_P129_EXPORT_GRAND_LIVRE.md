# P129 — Le grand livre s'exporte tel qu'il se lit

> Suite directe de P128, et de la dette qu'il avait laissée ouverte : la balance
> exporte depuis P123, le grand livre non.

## Le défaut, mesuré

`LedgerView` affichait le grand livre — désormais dans l'ordre du journal, avec
son solde courant (P128) — mais **n'offrait aucun moyen de le sortir**. Un
cabinet qui doit joindre le grand livre d'un compte à un dossier de révision le
recopiait à la main, ou exportait la balance et perdait les mouvements.

## La règle

> **Un export dit ce qu'il emporte, et il l'emporte sans le recalculer.**

L'export applique exactement le contenu de l'écran : même ordre, même solde
courant, même sens. Le solde part **signé** (comme dans le calcul : négatif =
créditeur) **et** le sens part en clair (`D`, `C`, `—`) : le fichier se relit
aussi bien par un tableur que par un humain.

## Livré

- `src/lib/grandLivreOrdre.ts` — `csvGrandLivre(mouvements)` : en-tête
  `"Date";"N°";"Libellé";"Débit";"Crédit";"Solde";"Sens"`, séparateur `;`,
  guillemets échappés `""`, pas de BOM dans le contenu (l'écran l'ajoute au
  téléchargement, même convention que P123), en-tête seul si la liste est vide.
- `src/pages/Accounting.tsx` — bouton « Exporter » dans l'en-tête du grand livre,
  `disabled` sans mouvement, `title` qui dit ce qu'on emporte ou pourquoi on ne
  peut pas ; nom de fichier `grand_livre_<compte>_<n>_mouvement(s).csv`.
- `src/lib/__tests__/grandLivreOrdre.test.ts` — 20 tests (13 de P128, 7 de P129).

## Mesures

- En-tête exact, sept colonnes, une ligne par mouvement, ordre du journal :
  `"2026-01-15";"1";"Ligne l1";"1000000";"0";"1000000";"D"`.
- Compte créditeur : `"-750000";"C"` — le signe et le sens ne se contredisent pas.
- Solde nul : `"0";"—"` — un solde nul ne s'invente pas un sens.
- Libellé `Fournisseur "divers"` → `"Fournisseur ""divers"""`.
- Aucun mouvement : une seule ligne (l'en-tête), jamais un fichier tronqué.
- Garde vérifiée **en échec** : solde remplacé par une cellule vide et colonne
  `Sens` retirée → **4 tests** tombent ; restauré → 20/20.

## Cycle

`tsc` 0 · `vitest` **1325/1325** (124 fichiers, 7 nouveaux) · build 12,35 s /
2 580,03 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne**
(910 exports, 105 de test seul) · `audit:aria` **0** (239 contrôles, 294 boutons).

## Reste

- L'export ne porte **pas** de ligne de totaux : un fichier de données se totalise
  dans le tableur, et le solde final est le solde de la dernière ligne.
- Toujours pas de lien inverse grand livre → balance (assumé P115).
