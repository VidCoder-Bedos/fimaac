# P81 — Un compte fautif ne se répare pas toujours d'un seul tiers

> Prompt archivé avant exécution, 28/11/2026. Lot P81.

## Le constat

La P80 réparait **tout un compte** d'un geste et l'avait écrit dans son « reste » :
« un compte à **plusieurs** auxiliaires légitimes ne se répare pas d'un tiers
commun ». C'est exactement le cas du plan SYSCOHADA réel : `4011` porte
plusieurs fournisseurs, `4111` plusieurs clients. Or la faute, elle, est
**groupée** : c'est *un* mauvais tiers qu'on a posé sur *un* compte, sur
plusieurs pièces (un import qui a rempli la même colonne partout). Réparer
« le compte » revient à donner un seul auxiliaire à des pièces qui, après
correction, devraient en porter plusieurs — la réparation créerait une
information fausse, silencieusement.

## La décision

**L'unité de réparation est le couple (compte, tiers fautif).**
`reparerGroupeTiers(companyId, accountId, depuisTierId, versTierId | null)` :

| Élément | Comportement |
|---|---|
| cible | lignes du compte dont le tiers courant est **`depuisTierId`** *et* qui sont incohérentes ; les autres lignes du même compte sont intouchées |
| `versTierId` | substitut vérifié **une fois** (`incoherencesTiers`, règle P76) puis appliqué au groupe |
| `null` | détache le tiers du groupe seulement |
| groupe vide | refus explicite « rien à réparer » |
| trace | une ligne d'audit `REPARE_TIERS_GROUPE` avec l'ancien code et le nouveau |

À l'écran, chaque compte affiche désormais **ses tiers fautifs** : « Tiers posé
à tort : CLI001 — Société Alpha SARL, 2 ligne(s) », avec un sélecteur de tiers
conforme et *Tout corriger (n)* / *Tout détacher (n)* **pour ce tiers-là**. Quand
le compte n'a qu'un seul tiers fautif, la réparation porte sur le compte entier
(`reparerTiersDuCompte`, P80) : le cas simple reste un clic. Le tableau
ligne à ligne de la P78 est conservé sous chaque compte.

## Le garde-fou

`src/lib/__tests__/reparationParTiers.test.ts` (6 tests) :

- deux mauvais clients distincts (`CLI001`, `CLI002`) sur `4011`, deux pièces
  chacun : réparer `CLI001` → **2** lignes corrigées, les **2** pièces de
  `CLI002` gardent leur tiers, balayage encore à 2 ; puis réparer `CLI002` vers
  `FOU002` → balayage **vide** (le compte porte bien deux fournisseurs) ;
- détachement d'un seul groupe : les lignes de l'autre mauvais tiers
  conservent le leur ;
- substitut incompatible → refus, **4** fautes toujours là ;
- couple sans ligne fautive (`FOU001`, pourtant présent sur le compte) → refus
  « rien à réparer » ;
- **une** trace, avec `CLI001` → `FOU001` et « 2 ligne(s) » ;
- garde-fou de source : l'écran appelle les **deux** réparations et affiche
  « réparation de ce tiers seulement ».

## Ce qui n'est pas fait

- Pas de sélection à la carte (des lignes cochées à travers plusieurs comptes) ;
- le groupement se fait par tiers **courant** : si les lignes fautives portent
  déjà des tiers différents et qu'il faut un seul auxiliaire au final, c'est la
  réparation de compte (P80) ou le détail ligne à ligne (P78) ;
- pas de DOM de test.
