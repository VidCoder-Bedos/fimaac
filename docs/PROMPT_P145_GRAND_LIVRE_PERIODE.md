# P145 — Le grand livre d'une période, avec son solde d'ouverture

> Restes de la P129 et de la P144 : le grand livre se lisait **entier** (tout
> l'historique du compte). « Le grand livre de mars » demandait de filtrer à
> l'œil — et un simple filtre sur les lignes aurait laissé l'écran muet sur le
> point de départ.

## Le défaut, mesuré

| Constat | Conséquence |
|---|---|
| `mouvementsDuCompte(entries, acc)` ne prend aucune borne | aucune période n'est posable ; l'écran montre l'historique complet |
| la première ligne d'un mois porte un solde cumulé **sans que l'écran dise d'où il vient** | « 60 000 » au 10 mars ne s'explique que par un mois précédent invisible |
| l'export porte tous les mouvements | « le grand livre de mars » ne s'exportait pas |

## La règle

> **Un grand livre qui commence quelque part dit où il commence.**

Ce que ce lot ne prétend pas faire : recalculer les soldes. Une somme ne change
pas parce qu'on la coupe ; le solde cumulé d'une ligne reste le solde du compte
après elle. Ce qui manquait, c'est **l'ouverture** — et c'est elle que l'écran
annonce désormais, avec le nombre de mouvements hors période. Une fenêtre
invalide (date illisible, `du` après `au`) **ne filtre rien** : un filtre muet
vaut mieux qu'un grand livre vide sans explication.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/grandLivrePeriode.ts` | `mouvementsDansFenetre(mouvements, du, au)` → `{ ouverture, lignes, horsFenetre }`, `resumerFenetre(...)` → phrase de l'écran (`null` sans fenêtre), `fenetreValide` interne |
| `src/pages/Accounting.tsx` | `?du=` / `?au=` par `useRechercheUrl` (la période est un lien), deux champs de date nommés, phrase d'ouverture + bouton « retirer la période », export CSV nommé avec la fenêtre |
| `src/lib/grandLivreOrdre.ts` | `MouvementGrandLivre` devient un type exporté |
| `src/lib/__tests__/grandLivrePeriode.test.ts` | 15 tests |

## Mesures

- `401` : `[l1 +100 000 le 05/03, l2 −40 000 le 10/03, l3 +10 000 le 02/04]` ;
- mars → lignes `l1, l2`, ouverture `0`, soldes `[100 000, 60 000]`, `1` hors période ;
- avril → ouverture **60 000**, une ligne, solde `70 000` ;
- borne basse seule (`du = 10/03`) → ouverture `100 000`, soldes `[60 000, 70 000]` ;
- période vide (février) → **aucune** ligne, ouverture `0`, **3** hors période ;
- fenêtre `06/03 → 30/04` : `ouverture + Σ(débit − crédit) = 70 000` = solde final du compte ;
- dates illisibles (`01/03/2026`, `2026-3-1`) et ordre inversé → **tout** le grand livre ;
- phrase : « Grand livre du 2026-03-01 au 2026-03-31 : 2 mouvement(s), solde d'ouverture 0 FCFA (nul) · 1 mouvement(s) hors période. » ; avril → « créditeur »… non : **débiteur** (60 000 ≥ 0) ;
- démonstration : sur **tous** les comptes mouvementés, `ouverture + Σ` de la fenêtre égale le solde de sa dernière ligne.

## Défauts trouvés en écrivant les tests

1. **Le « rebasage » est un no-op** : `ouverture + cumul` redonne exactement le
   solde cumulé d'origine. La documentation et un commentaire de test disaient
   le contraire — corrigés (les tests, eux, passaient). Ce qui compte est
   l'**ouverture annoncée**, pas un recalcul.
2. `fenetreValide` exporté pour rien : la garde des exports morts l'a vu
   (`106 > 105`) → passé **interne**, testé par le comportement.

## Gardes exécutées en échec

| Injection | Résultat |
|---|---|
| `ouverture` forcée à `0` | **4 rouges** |
| calcul de la fenêtre remplacé par « tout le grand livre » + phrase retirée de l'écran | **2 rouges** |
| restauration | **15/15** |

## Vérifications

`tsc --noEmit` 0 erreur · `vitest` **1528/1528** (140 fichiers) · build 14,30 s /
2 600,41 kB (gzip 739,07) · `check:conflicts` propre · `audit:dead` **951 exports,
0 mort, 0 interne, 105 de test seul** · `audit:aria` **0** (247 contrôles, 301 boutons).

## Reste

- le grand livre n'a toujours **pas de sélection** (seul tableau dans ce cas) ;
- la période est **libre** : elle ne propose pas les exercices du dossier ;
- l'export d'une période part **sans ligne d'ouverture** (le CSV a 7 colonnes, la
  phrase d'ouverture n'y est pas) ;
- les tableaux de la **liasse** gardent leur navigation native.
