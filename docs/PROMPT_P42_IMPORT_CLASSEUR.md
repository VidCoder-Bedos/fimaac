# PROMPT — Lot 46 : l'import lit les classeurs, et se prévisualise

> Prompt rédigé **avant** exécution, exécuté immédiatement.

## Contexte constaté (restes de la P41)

Le registre de la P41 a laissé deux dettes, écrites :

> Reste : L'import ne lit que du texte délimité (un `.xlsx` doit être converti) ;
> l'écran ne propose pas encore de **prévisualisation** avant de valider le fichier.

Ce sont précisément les deux choses qu'un cabinet fait en vrai : il reçoit un
classeur (`journal.xlsx`, `export.xlsx`), et il **regarde** ce qu'il va importer
avant de l'importer. Demander une conversion en CSV, c'est déplacer le problème
chez l'utilisateur ; importer sans prévisualisation, c'est écrire à l'aveugle.

## Spécification

| # | Exigence | Traduction |
|---|---|---|
| 1 | Un seul lecteur | `parseEntriesGrid(grid, opts)` porte toutes les règles ; `parseEntriesDelimited` n'est plus que « texte → grille → grille » |
| 2 | Les cellules Excel ne sont pas du texte | une date de cellule (`Date`) est lue comme une date ; un montant numérique reste un montant |
| 3 | Une seule extraction de feuille | `xlsxGrid.sheetToGrid` — la copie privée de `liasse.ts` disparaît |
| 4 | Aucune bibliothèque payée deux fois | `exceljs` reste chargé **dynamiquement** : un écran qui n'importe pas de classeur ne le télécharge pas |
| 5 | Prévisualisation obligatoire | l'écran montre les pièces (date, journal, lignes, débit, crédit, écart) et les refus **avant** d'écrire |
| 6 | Un bouton qui dit ce qu'il fait | « Importer N pièce(s) » n'est actif que si la prévisualisation est saine |
| 7 | Mêmes refus, mêmes motifs | équilibre, dates, comptes, journaux : les règles de la P41 s'appliquent telles quelles au classeur |

## Décisions

| Décision | Raison |
|---|---|
| La prévisualisation utilise le **lecteur**, pas l'action | analyser ne doit rien écrire : c'est le même code que l'import, mais sans la mutation. Un aperçu qui écrirait serait un import déguisé. |
| Le fichier texte est lu dans le champ de collage | un CSV affiché puis analysé se corrige à la main : c'est souvent plus rapide que de renvoyer un fichier. |
| L'écart par pièce est affiché même s'il est nul | montrer `0` est la seule façon de prouver l'équilibre ; l'afficher seulement en cas d'erreur laisserait croire à une absence de contrôle. |
| `sheetToGrid` sort de `liasse.ts` | deux extractions de classeur finissent par diverger sur les formules et le texte enrichi. |
| La première feuille est lue, et son nom est annoncé | un classeur multi-feuilles doit dire **laquelle** a été lue. |
| Une feuille vide est refusée | « 0 ligne » sans motif est le défaut que l'audit reprochait à l'import de balance (P0-4). |

## Fichiers touchés

`src/lib/xlsxGrid.ts` (nouveau : `sheetToGrid`, `gridIsEmpty`, `readWorkbookGrid`) ·
`src/lib/liasse.ts` (extraction déléguée) ·
`src/lib/entryImport.ts` (`parseEntriesGrid`, dates `Date`, `parseEntriesDelimited`
réduit à la découpe) · `src/lib/actions.ts` (`importEntries` accepte texte **ou**
grille) · `src/pages/Accounting.tsx` (sélecteur de fichier, prévisualisation,
bouton « Importer N pièce(s) ») · `src/lib/__tests__/entryImport.test.ts`
(6 tests de plus).

## Vérifications attendues

`tsc` 0 erreur · `vitest` complet · build · `check:conflicts` · dossier de
démonstration inchangé (TVA nette **2 473 332**).
