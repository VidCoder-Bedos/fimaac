# P139 — Une fiche tiers qui porte des écritures ne s'efface pas

> Promesse ouverte depuis la P111 : « les autres tableaux n'ont pas de sélection ».
> La balance l'a eue en P123 ; le plan des tiers en avait besoin pour une raison
> plus grave que le confort — sa corbeille ne refusait rien.

## Le défaut, mesuré

`deleteThirdParty` ne faisait qu'une chose : retirer la fiche du tableau.

Sur la démonstration (`seedDatabase`), supprimer `CLI001` produisait :

| Constat | Mesure |
|---|---|
| lignes pointant vers un tiers inexistant | **10** |
| trace d'audit écrite | **aucune** (journal 2 → 2) |
| conséquence visible | « Tiers incohérents » affiche soudain « tiers inconnu du dossier (tier-client-1) » |
| conséquences silencieuses | balance âgée sans la fiche, `CompAuxNum` vide dans le FEC |

Et sur la démo, **les 9 fiches** portent des écritures : le bouton corbeille était
donc, sur ce dossier, une machine à fabriquer des orphelines.

## La règle

> **On ne peut pas effacer ce qu'on ne peut pas détacher.**

- une fiche **utilisée** refuse la suppression en nommant ses pièces, son nombre
  de lignes et le chemin de réparation (le détachement ligne à ligne existe
  depuis la P93) ;
- une fiche **libre** se supprime, et le journal le dit (`DELETE_THIRD_PARTY`) ;
- un **lot** juge chaque fiche **avant** de retirer quoi que ce soit : les refus
  sont nommés un par un, jamais résumés à un compteur.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/suppressionTiers.ts` (nouveau, pur) | `ecrituresDuTiers`, `motifRefusSuppression`, `planifierSuppression` ; types internes |
| `src/lib/selectionTiers.ts` (nouveau, pur) | `resumeSelectionTiers` (total/affichées, clients, fournisseurs, solde), `csvTiers` |
| `src/lib/actions.ts` | `deleteThirdParty` rend un `ActionIssue` et refuse en nommant ; `deleteThirdParties` (lot, une trace par fiche) |
| `src/pages/Accounting.tsx` | plan des tiers : case d'en-tête indéterminée, case par fiche nommée, barre de sélection (hors vue, clients/fournisseurs, solde affiché), « Exporter la sélection », « Supprimer la sélection », Échap, corbeille unitaire qui **affiche** le refus |
| `src/lib/__tests__/tiersLot.test.ts` | 18 tests |

## Mesures

- **pur** : `ecrituresDuTiers` rend les pièces une fois chacune dans l'ordre du
  journal ; refus = « CLI001 : 2 écriture(s) sur 2 ligne(s) … VE-001, VE-002 …
  Tiers › Lignes incohérentes » ; fiche inconnue = refus nommé ; lot = ordre
  demandé, dédoublonné, un refus par fiche (dont `—` / « fiche inconnue ») ;
- **actions, sur la démo** : supprimer une fiche utilisée → `ok:false`, la fiche
  est là, **aucune** trace ; supprimer une fiche libre (créée pour l'occasion,
  puisque les 9 fiches de la démo portent des écritures) → supprimée, journal
  **+1**, `DELETE_THIRD_PARTY` ; lot mixte `[LIB1, LIB2, CLI001]` → **2**
  supprimées, **1** refus nommée ; après refus, **0** ligne orpheline et
  `incoherencesTiers` vide ; lot vide → ni action ni trace ;
- **sélection** : 3 cochées dont 1 hors vue → `total 3 · affichées 2`, 1 client +
  1 fournisseur, solde **600** (jamais celui de la fiche cachée) ; sélection vide
  → zéro partout ; mêmes règles que le journal (partielle → toutes) ;
- **CSV** : en-tête du dépôt, type lisible (« Client »), guillemets échappés,
  liste vide = en-tête seul ;
- **écran** : gardes de source sur les deux cases nommées, l'en-tête indéterminé,
  Échap, les deux lots et le refus affiché par la corbeille.

## Gardes exécutées en échec

| Injection | Résultat |
|---|---|
| refus retiré de `deleteThirdParty` + trace retirée | 3 rouges (refus, trace, orphelines) |
| cases renommées sans « Sélectionner… » + barre sans solde | 2 rouges (gardes de source) |
| restauration | **18/18** |

## Vérifications

`tsc --noEmit` 0 erreur · `vitest` **1445/1445** (134 fichiers) · build 9,74 s /
2 591,16 kB · `check:conflicts` propre · `audit:dead` **935 exports, 0 mort,
0 interne, 104 de test seul** · `audit:aria` **0** (242 contrôles, 298 boutons).

## Reste

- le **plan comptable** et le **grand livre** n'ont toujours pas de sélection ;
- la suppression en lot ne demande pas de confirmation (le refus, lui, protège
  les fiches qui portent des écritures) ;
- une fiche dont les écritures sont **toutes en brouillon** est refusée comme une
  autre : le motif ne distingue pas encore brouillon de validé ;
- la sélection des tiers n'est pas **publiée** pour la palette ⌘K (la balance non
  plus).
