# P89 — Un exercice N-2 n'est pas l'exercice courant

> Prompt archivé avant exécution. Lot livré sur la base de la P88 (PR #103).

## Le constat

La P72 a réuni la lecture des en-têtes de balance dans `balanceEntetes.ts`, avec
une **période par colonne** : N et N-1. La P87 du registre laissait ouvert un
point précis : « reste la période N-2 ».

Mesure sur la base `de7ea8c`, une balance à trois exercices
(`Compte · Libellé · SD N · SC N · SD N-1 · SC N-1 · SD N-2 · SC N-2`, ligne
`4111 Clients 1 000 … 500 … 300`) :

| Lecteur | Avant la P89 |
|---|---|
| `detecterEntetesBalance` | `mouvementDebitN = 6`, `mouvementCreditN = 7` — les colonnes **N-2** deviennent les mouvements de **l'exercice courant** |
| `parseBalanceGrid` (import) | `{ débit: 0, crédit: 300 }` — la balance affiche **300 au crédit** au lieu de **1 000 au débit** |
| `parseBalance6Grid` | lit correctement N et N-1, mais **ne dit rien** des colonnes N-2 |

Deux défauts distincts, tous les deux silencieux :

1. **La période inconnue vaut N.** `periodeDe` ne connaît que `n1` ; tout le
   reste — `N-2`, `N-3`, `exercice antérieur` — retombe sur « N ». Un exercice
   de plus dans le fichier devient donc le chiffre de l'année.
2. **Une colonne reconnue peut changer de catégorie.** Quand le créneau
   « solde débiteur N » est déjà pris, le `if (e[cle] < 0)` échoue **sans
   `continue`** : la même colonne retombe dans la branche des **mouvements** et
   s'y installe. C'est le chemin exact par lequel N-2 est devenue N.

## La décision

> Une colonne d'un exercice qu'on ne modélise pas est **écartée**, pas
> reclassée — et l'écart se dit.

1. `balanceEntetes.ts` : la période d'une colonne est lue **avant** sa
   catégorie. `n`, `n1`, `n2` (N-2, N-2 écrit « N-2 », « nmoins2 »,
   « avant-dernier ») et « antérieure » (N-3 et au-delà) sont distinguées ; une
   colonne de période antérieure n'est affectée à **aucun** créneau, elle est
   consignée dans `ignorees` (index de colonnes) et comptée comme colonne de
   montants, pour que l'en-tête reste reconnu.
2. Chaque branche se termine par un `continue` **dès qu'elle a reconnu la
   colonne**, prise ou non : plus de glissement solde → mouvement.
3. Les deux lecteurs disent l'écart : « Colonne(s) d'un exercice antérieur à N-1
   ignorée(s) : « Solde débiteur N-2 » … — un exercice N-2 n'est pas l'exercice
   courant. » Et si **seules** des colonnes antérieures existent, le fichier est
   **refusé** avec ce motif, au lieu d'être lu de travers.

## Périmètre

- `src/lib/balanceEntetes.ts` : `PeriodeColonne` étendue, `periodeDe`,
  `EntetesBalance.ignorees`, `continue` systématiques.
- `src/lib/balanceImport.ts` et `src/lib/balance6.ts` : avertissement nommé,
  refus quand l'exercice courant est absent.
- `src/lib/__tests__/balanceExercices.test.ts` (nouveau).

## Hors périmètre

- Aucune importation de N-2 : le dossier ne modélise que N et N-1 ; reconnaître
  N-2 sert à l'écarter, pas à l'ajouter.
- Le repli positionnel (balance sans en-tête) n'est pas modifié.

## Critères d'acceptation

1. Sur la balance à trois exercices, l'import lit `4111` à **1 000 au débit**
   (et non 300 au crédit) ; `balance6` lit N = 1 000 débit, N-1 = 500 crédit.
2. Les deux lecteurs **nomment** les colonnes écartées dans un avertissement.
3. Une balance à un seul exercice (N seul) ne produit **aucun** avertissement
   nouveau — la régression ne doit pas faire du bruit sur les fichiers sains.
4. Un fichier dont **seules** des colonnes N-2 existent est **refusé** avec un
   motif explicite.
5. Une colonne « solde débiteur N » déjà prise ne glisse plus dans les
   mouvements (garde-fou de test sur `detecterEntetesBalance`).
6. `tsc`, `vitest`, `vite build`, `check:conflicts`, `audit:dead` (0 mort,
   0 interne) et `audit:aria` (0 anomalie) passent.
