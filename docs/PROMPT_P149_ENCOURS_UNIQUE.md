# P149 — Un seul calcul d'encours, deux présentations

> Promesse 16 : « balance âgée **et** échéancier : deux calculs subsistent ».
> Deux écrans, deux boucles sur les écritures, deux compensations, deux
> projections — et rien qui garantisse qu'ils tombent sur le même total.

## Le défaut, mesuré

| Constat (relevé dans `ledger.ts`, avant ce lot) | Conséquence |
|---|---|
| `agedBalance` parcourt `entries` × `tiers` × `lines`, filtre les lignes non lettrées, appelle `compenserOuverts`, range en tranches | premier calcul |
| `echeancier` reparcourt la **même** boucle, refiltre, rappelle `compenserOuverts`, puis retrouve sa pièce par `ref` | second calcul, écriture recopiée |
| les règles P132 (échéance du tiers) et P133 (compensation FIFO) sont écrites **deux fois** | une correction dans l'une ne se propage pas à l'autre |
| aucune assertion ne compare les deux totaux | les deux écrans pouvaient diverger en silence |

## La règle

> **Un encours se calcule une fois ; ce qui change, c'est la présentation.**

`encoursOuverts.ts` rend, par tiers, les **pièces encore ouvertes** avec leur
identité (`entryId`, `lineId`, `ref`), leur numéro, leur libellé, leur échéance,
leur **reste signé** (positif = à recevoir, négatif = à payer ou avance) et leur
**retard** à la date d'observation. La balance âgée en fait des tranches,
l'échéancier une liste triée par échéance : les deux ne calculent plus, donc ne
peuvent plus diverger.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/encoursOuverts.ts` (nouveau) | `encoursParTiers(entries, tiers, now)` → `EncoursTiers[]` (`tier`, `pieces`, `total`) ; échéance, compensation et retard y vivent une seule fois |
| `src/lib/ledger.ts` | `agedBalance` et `echeancier` deviennent des **projections** : plus de boucle sur `entries`, plus d'appel à `compenserOuverts` |
| `src/lib/__tests__/encoursOuverts.test.ts` (nouveau) | 16 tests : moteur, non-divergence, démonstration, gardes de source |
| gardes P132, P133, P134 | **réécrites** vers le moteur commun (intention conservée : les restes viennent de la compensation pure, l'échéance des conditions du tiers) |

## Mesures

Fixture : facture 100 000 le 10/01 (échéance 09/02), règlement partiel 40 000 le
10/02, facture fournisseur 50 000 le 01/03 (échéance 30/04), une ligne lettrée,
une écriture en brouillon ; observation au 20/04.

- moteur : client → **1 pièce**, reste **60 000**, échéance **09/02**, retard **70 j** ;
  fournisseur → reste **−50 000**, échéance 30/04 ; lettrée et brouillon exclues ;
- **non-divergence** : par tiers, `total` de la balance âgée = somme de
  l'échéancier ; nombre de pièces ouvertes identique (`open` vs lignes) ;
  globalement, la somme des deux présentations est la même ;
- tranches : `[0, 0, 0, 60 000]` → somme = total (70 j de retard) ;
- signes : échéancier `days = -70, overdue: true` (jours **restants**), balance
  `days = 70` (retard) — deux vocabulaires, un seul calcul ;
- démonstration : sur **toutes** les fiches du dossier, les deux totaux coïncident,
  et la somme générale est non nulle (le test échoue si la démo n'a plus d'encours).

## Gardes exécutées en échec

| Injection | Résultat |
|---|---|
| le moteur ignore `line.letter` (lettrage explicite) | **5 rouges** dans les nouveaux tests + 3 dans les gardes P134 |
| le sens des jours de l'échéancier s'inverse (`days = p.retard`) | inclus dans les 8 rouges ci-dessus |
| restauration | **16/16** et **77/77** sur les six fichiers d'encours |

## Vérifications

`tsc --noEmit` 0 erreur · `vitest` **1577/1577** (144 fichiers) · build 12,00 s /
2 609,32 kB (gzip 740,69) · `check:conflicts` propre · `audit:dead` **961 exports,
817 vivants, 105 de test seul, 0 interne, 0 mort** · `audit:aria` **0** (249
contrôles, 303 boutons) · `audit:tables` **0 anomalie**.

## Reste

- l'échéancier reste **plat** (une ligne par reste, tous tiers mêlés) : pas de
  regroupement par fiche à l'écran ;
- le moteur ne rend pas les pièces **lettrées** (par construction) : un écran qui
  voudrait montrer « ce qui est réglé » aurait besoin d'un second calcul ;
- la balance âgée ne dit pas **quelle** pièce vieillit dans une tranche (l'écran
  n'affiche que les montants) ;
- les deux écrans consomment des **tableaux** : pas de sélection, pas d'export par
  ligne depuis la balance âgée.
