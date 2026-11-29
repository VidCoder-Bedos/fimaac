# P70 — Un montant, cinq lecteurs, un seul jugement

> Prompt archivé avant exécution, 28/11/2026. Lot P70.

## Le constat

La P69 avait ramené les **deux lecteurs de balance** à une règle, et laissé sa
limite écrite : « le même montant se juge encore ailleurs — `lastIndexOf(",")`
apparaît dans 5 fichiers ». Mesure faite sur une même cellule, cinq lecteurs :

| Cellule | noyau balance | `importers` | `format` (saisie) | `entryImport` | `ocr` |
|---|---|---|---|---|---|
| `1,250,000` | 1 250 000 | **1** | **1** | **1 250** | — |
| `12,345` | 12 345 | **12** | **12** | **12,345** | 12 345 |
| `2 500-` | −2 500 | **+2 500** | **+2 500** | `null` | — |
| `500 000 D` | 500 000 | 500 000 | 500 000 | **`null`** | — |
| `1 250 000 TTC` | `null` | 0 | 0 | `null` | 1 250 000 |

Quatre réponses pour une cellule. « 1,250,000 » valait **1 franc** dans l'import
universel et dans la saisie de formulaire — une balance entière importée à 1
FCFA près, sans erreur affichée. « 2 500- » perdait son signe (une charge lue en
produit) et « 500 000 D » était refusé par l'import d'écritures.

## La décision

**Une règle de lecture, cinq politiques d'appel.** `src/lib/montant.ts` porte
`parseMontant` : ce qui est un montant, et sa valeur exacte. Les quatre autres
lecteurs y **délèguent** et ne gardent que leur contrat :

| Lecteur | Contrat conservé (politique, pas règle) |
|---|---|
| `importers.parseAmount` | jamais d'exception, `0` si illisible, entier FCFA, cellules `{result}`/`{text}` d'Excel |
| `format.parseFcfa` | multiplicateurs compacts `1,5 M` / `250 k`, `0` si illisible |
| `entryImport.parseImportAmount` | cellule vide = `0`, cellule illisible = **`null`** (ligne refusée avec son motif) |
| `ocr.normalizeAmount` | bruit OCR retiré d'abord, puis même règle ; rend une chaîne entière |

La règle, dans l'ordre (l'ordre porte du sens) : parenthèses et signe (final
comme initial, y compris `−` typographique) → monnaie **avant** le suffixe (le
`D` de `USD` n'est pas un débit) → étiquette fiscale accolée (`TTC`, `HT`,
`TVA`) → suffixe de sens `D`/`C`/`Dr`/`Cr` → séparateurs (le dernier rencontré
est décimal ; une virgule suivie de trois chiffres est un millier).

## Le garde-fou

`montantUnique.test.ts` : les cinq lecteurs donnent le même franc sur onze
montants pièges ; les deux bugs mesurés ne peuvent plus revenir ; les politiques
d'appel sont **écrites** (vide, illisible, multiplicateurs) ; et une garde sur
le source : **un seul fichier de `src/lib` contient `lastIndexOf(",")`** —
`montant.ts`.

## Critères d'acceptation

- `1,250,000` = **1 250 000** partout (aujourd'hui : 1, 1, 1 250, 1 250 000) ;
- `12,345` = **12 345** partout ; `2 500-` = **−2 500** partout ;
- `500 000 D` lu par l'import d'écritures (aujourd'hui `null`) ;
- `−3 000` (signe typographique) = **−3 000** partout ;
- `1 250 000 TTC` = **1 250 000** ; `abc` reste refusé par le noyau ;
- `1,5 M` = **1 500 000** seulement par la saisie (multiplicateur assumé) ;
- les 738 tests passent, dont les 733 antérieurs sans retouche ;
- dossier de démonstration inchangé (TVA 2 473 332, IS dû 201 900, actif =
  passif 27 960 921).

## Les mesures

Après le lot, la même table :

| Cellule | noyau | `importers` | `format` | `entryImport` | `ocr` |
|---|---|---|---|---|---|
| `1,250,000` | 1 250 000 | **1 250 000** | **1 250 000** | **1 250 000** | **1 250 000** |
| `12,345` | 12 345 | **12 345** | **12 345** | **12 345** | **12 345** |
| `2 500-` | −2 500 | **−2 500** | **−2 500** | **−2 500** | **−2 500** |
| `500 000 D` | 500 000 | 500 000 | 500 000 | **500 000** | 500 000 |
| `1 250 000 TTC` | **1 250 000** | **1 250 000** | **1 250 000** | **1 250 000** | 1 250 000 |
| `−3 000` | −3 000 | −3 000 | −3 000 | −3 000 | −3 000 |

Ce qui reste volontairement différent, et pourquoi :

| Cas | Comportement | Raison |
|---|---|---|
| `1,5 M` | `format` 1 500 000 ; noyau `null` | multiplicateur de **saisie compacte**, jamais dans un fichier importé |
| `abc` | noyau `null`, `importers`/`format` `0`, `entryImport` `null` | trois politiques d'appel assumées : refus, silence, rejet de ligne |
| `""` | `entryImport` 0, noyau `null` | une cellule vide n'est pas une erreur d'import, mais ce n'est pas un montant |
| `1 234,56` | noyau/`entryImport` 1 234,56 ; `importers`/`format`/`ocr` **1 235** | arrondi au franc des écrans et de l'import, exactitude conservée dans la lecture |

Un seul fichier de `src/lib` contient encore le choix du séparateur décimal
(`lastIndexOf(",")`) : `montant.ts` — vérifié par test.

## Les vérifications

- `npx tsc --noEmit` : **0 erreur**.
- `npx vitest run` : **738/738** (72 fichiers, 5 nouveaux ; les 733 antérieurs
  passent sans retouche).
- `npx vite build` : **12,70 s** (2 485,77 kB, −1,36 kB).
- `npm run check:conflicts` : propre.
- Dossier de démonstration inchangé : TVA 2 473 332, IS dû 201 900, crédit
  318 100, actif = passif 27 960 921.

## Ce qui reste ouvert

- **La détection de colonnes reste double** entre `balance6` et
  `balanceImport` (hérité de la P69, non traité ici) : les mêmes en-têtes sont
  reconnus par deux chemins, et seule leur sortie a été comparée.
- **Les dates ne sont pas unifiées** : `entryImport.parseImportDate` a sa règle,
  l'OCR a la sienne, la saisie en a une troisième. Un lot symétrique à celui-ci
  se justifie (« une date, un seul lecteur »), et il toucherait davantage
  d'écrans.
- **Le noyau ne lit pas tous les mots** : `TTC`, `HT`, `TVA` sont retirés comme
  étiquettes ; un autre mot accolé (`12 000 net`, `5 000/mois`) reste refusé —
  volontairement, pour que « abc » ne devienne pas un montant.
- **`1,234` reste ambigu** (1 234 ou 1,234 ?) : la règle FCFA tranche pour les
  milliers quand trois chiffres suivent et que la chaîne est longue. C'est écrit,
  pas deviné — et c'est le seul endroit où le noyau devine.
