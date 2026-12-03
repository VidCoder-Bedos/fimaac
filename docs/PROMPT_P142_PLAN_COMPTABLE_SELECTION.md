# P142 — Le plan comptable se coche

> Promesse ouverte depuis la P111 : « les autres tableaux n'ont pas de sélection ».
> Le journal l'a eue (P96), la balance (P123), les tiers (P139). Le plan comptable
> restait le dernier grand tableau de Comptabilité qu'on ne pouvait que lire.

## Le défaut, mesuré

Dans `ChartView`, les comptes sont rangés en **classes dépliables** ; rien ne
permettait d'en emporter un sous-ensemble : « donne-moi les comptes de trésorerie
avec leur sens et leur imputabilité » demandait de recopier à la main depuis
l'écran.

Et le piège propre au plan : une sélection naïve prendrait `accounts` — donc des
comptes **repliés**, invisibles à l'écran. C'est exactement ce que la P123 avait
interdit pour la balance (« l'export n'emporte que ce qu'on peut relire »).

## La règle

> **Ce qui est replié n'est pas sélectionnable, et le seul lot honnête sur un plan
> est un export.**

Un compte ne se valide pas, ne se rejette pas, ne se supprime pas : proposer
« supprimer la sélection » serait un mensonge (leçon de la P123). La barre dit en
revanche ce que l'export emporte : combien d'**imputables**, combien de **titres**,
et quelles **classes** — trois informations qu'un plan comptable a réellement.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/selectionComptes.ts` (nouveau, pur) | `resumeSelectionComptes` (total/affichés, imputables, titres, classes triées), `csvComptes` |
| `src/pages/Accounting.tsx` | plan comptable : case d'en-tête indéterminée dans la barre d'outils, case par compte nommée, surlignage, barre de sélection, « Exporter la sélection », Échap |
| `src/lib/__tests__/selectionComptes.test.ts` | 17 tests |

## Mesures

- **barre** : 4 cochés dont 3 affichés → `total 4 · affichés 3`, **2** imputables,
  **1** titre, classes `[4, 6]` ; classes triées **quel que soit l'ordre reçu**
  (fixture 6 puis 4 → `[4, 6]`) ; cochée mais repliée → `affiches: 0`,
  `classes: []` ; sélection vide → zéro partout ;
- **bornes** : `comptesAffiches(plan, 4, "")` → les seuls comptes de la classe 4 ;
  tout replié → **rien** (donc pas de « tout cocher » sur un plan invisible) ;
  une recherche ouvre ce qu'elle trouve ;
- **CSV** : en-tête du dépôt, sens et imputabilité en clair (`"Crédit";"Non"`),
  guillemets échappés, liste vide = en-tête seul ; sur la démonstration, la
  classe 4 produit **une ligne par compte** et `imputables + titres = total` ;
- **écran** : gardes de source sur `visibles.map(...)`, l'en-tête indéterminé, les
  deux cases nommées, l'export filtré et Échap.

## Gardes exécutées en échec

| Injection | Résultat |
|---|---|
| en-tête dit « Compte … » au lieu de « Sélectionner … », classes résumées à un nombre, `codesAffiches` pris sur `accounts` | **3 rouges** (gardes de source) |
| `visibles` ignoré et classes non triées dans le module pur | **4 rouges** |
| restauration | **17/17** |

## Vérifications

`tsc --noEmit` 0 erreur · `vitest` **1489/1489** (137 fichiers) · build 13,06 s /
2 597,26 kB · `check:conflicts` propre · `audit:dead` **943 exports, 0 mort,
0 interne, 104 de test seul** · `audit:aria` **0** (244 contrôles, 300 boutons).

## Reste

- le **grand livre** n'a toujours pas de sélection ;
- `UseState` de sélection non publié pour la palette ⌘K (comme la balance et les
  tiers) ;
- aucune action autre que l'export : ni « voir ces comptes dans la balance », ni
  « grand livre des comptes cochés » ;
- la sélection survit à un changement de classe ouverte mais pas à un
  rechargement (elle n'est pas dans l'URL).
