# PROMPT — Lot 37 : le tri partout, et les codes se comparent comme des codes

> Prompt rédigé **avant** exécution, exécuté immédiatement.

## Contexte constaté

La PR #45 avait rendu triable **le journal des écritures** et laissé le reste à
faire, nommément : « étendre le tri (`SortableTh`) aux autres tables — balance,
documents, échéances ». Le registre le portait tel quel.

En regardant les écrans :

| Écran | État avant | Verdict |
|---|---|---|
| Journal des écritures | triable (P30/#45) | fait |
| **Balance générale** (6 colonnes) | aucun tri ; l'ordre est celui des codes | **à faire** |
| **Matrice des obligations** (Client, Obligation, Échéance, J restants, Montant, Statut) | aucun tri ; trié par échéance dans le calcul, sans le dire | **à faire** |
| Documents | **pas un tableau** : grille de cartes, avec recherche et filtres exercice/mois/dossier | rien à trier — décision ci-dessous |
| Calendrier légal (par mois) | groupé par mois, chronologique par construction | le tri par mois contredirait le calendrier |

## Le besoin que P30 ne pouvait pas voir

En rendant la balance triable, une colonne casse la comparaison générique :
**les codes de comptes**. `compareValues` lit les chiffres comme des nombres
(c'est ce qui fait qu'un montant se trie bien), donc il range :

```
601  <  4011        ← « 601 » avant « 4011 »
```

Or un plan comptable se lit `401` → `4011` → `4111` → `601`. Offrir ce tri
aurait été offrir **un tri faux**. D'où :

| Ajout | Rôle |
|---|---|
| `compareCodes` | comparaison strictement lexicographique, caractère par caractère |
| 4ᵉ paramètre `comparators` de `sortRows` | remplacer la comparaison **pour une colonne donnée**, sans toucher aux autres |

## Spécification

| # | Exigence | Traduction |
|---|---|---|
| 1 | Un seul composant d'en-tête | `SortableTh` extrait de `Accounting.tsx` vers `src/components/SortableTh.tsx`, réutilisé tel quel |
| 2 | Trois états partout | croissant → décroissant → **ordre d'origine** |
| 3 | État annoncé | `aria-sort` sur le `th`, flèche visible pour les autres |
| 4 | Codes justes | la balance triée sur « Compte » suit l'ordre du plan comptable |
| 5 | Montants justes | « Débit », « Crédit », « Solde D », « Solde C » se comparent en nombres |
| 6 | Échéances utiles | « J restants » trie sur le nombre de jours réels : un retard de 12 jours passe avant une échéance à 3 jours |
| 7 | Vides | un **zéro n'est pas un vide** ; un vide reste en fin de liste dans les deux sens |
| 8 | Rien d'inventé | pas de tri sur les écrans où il n'a pas de sens ; la raison est écrite |

## Décisions

| Décision | Raison |
|---|---|
| `SortableTh` sort de `Accounting.tsx` | un composant recopié trois fois diverge ; il devient la seule implémentation, et le journal la consomme désormais aussi. |
| Comparateur **par colonne**, pas un tri spécial | la balance doit trier ses codes comme des codes **et** ses montants comme des nombres, dans le même tableau. |
| Documents : pas de tri | ce n'est pas une table mais une grille de cartes, déjà filtrée par exercice, mois, dossier et recherche. Inventer des en-têtes pour les trier serait un habillage. |
| Calendrier légal : pas de tri | groupé par mois, chronologique par construction : le tri contredirait la lecture calendaire. Le tableau des échéances (matrice), lui, est triable. |
| Tri par « Statut » sur le **libellé** | les états n'ont pas d'ordre naturel ; le libellé français est au moins prévisible et annoncé par le titre de la colonne. |

## Fichiers touchés

`src/lib/tableSort.ts` (`compareCodes`, `RowComparator`, 4ᵉ paramètre) ·
`src/components/SortableTh.tsx` (nouveau) · `src/pages/Accounting.tsx` (balance triable,
en-tête extrait) · `src/pages/Obligations.tsx` (matrice triable) ·
`src/lib/__tests__/tableSort.test.ts` (6 nouveaux tests).

## Vérifications attendues

`tsc` 0 erreur · `vitest` (18 tests de tri, dont 6 nouveaux) · build · `check:conflicts`.
