# PROMPT — Lot 39 : l'autoliquidation, deux comptes et jamais un seul

> Prompt rédigé **avant** exécution, exécuté immédiatement.

## Contexte constaté (registre, point 9, reste)

La PR #49 a éclaté la TVA à la ligne. Le registre portait la suite :

> Reste : **autoliquidation** sur les achats intracommunautaires (TVA due = TVA
> déductible, sans flux) — elle demande créer les deux lignes de TVA à la saisie.

Aujourd'hui, un achat intracommunautaire n'a **aucun** traitement : s'il est
saisi HT, sa TVA n'existe nulle part ; s'il est saisi avec une TVA, elle est
comptabilisée comme une TVA récupérable ordinaire, et la dette correspondante
n'apparaît jamais. Dans les deux cas la déclaration est muette sur une opération
qui a eu lieu.

## Spécification

| # | Exigence | Traduction |
|---|---|---|
| 1 | Deux comptes, deux rôles | **4456** « TVA transférée par d'autres entreprises » (dette, crédit) et **4452** « TVA récupérable sur achats » (déduction, débit) — comptes **du plan**, pas inventés |
| 2 | Deux lignes ensemble | jamais une seule : l'écriture reste équilibrée (débit +X, crédit +X) |
| 3 | Rien de deviné | un achat n'est autoliquidable que si sa ligne porte un code `AUTOLIQ` ; sinon le module ne suppose rien |
| 4 | Taux porté | `AUTOLIQ`/`AUTOLIQ18` → 18 %, `AUTOLIQ9` → 9 %, plusieurs taux possibles dans une écriture |
| 5 | Écarts mesurés | dette comptabilisée ≠ base × taux → écart nommé, pas arrondi au silence |
| 6 | Action tracée | une action publique comptabilise le manque et écrit un audit `AUTOLIQ` |
| 7 | Refus explicites | rien à autoliquider, ou déjà comptabilisé : refus, pas un second 4456 |
| 8 | Neutre **et** visible | le net de TVA ne bouge pas (due = déduite), mais la déclaration porte le montant |

## Décisions

| Décision | Raison |
|---|---|
| L'autoliquidation est **déclarée** par un code taxe | c'est déjà la règle du produit : « on ne DEVINE pas un taux, on le lit ». Deviner la nature intracommunautaire d'un fournisseur demanderait une donnée que la base ne porte pas encore (pays du tiers). |
| `bookAutoliquidation` ajoute **le manque**, pas le total | si une partie est déjà comptabilisée, on complète ; on n'ajoute jamais un second 4456. |
| `totals.autoliquidee` s'ajoute sans toucher au net | la neutralité est arithmétique (4452 débit = 4456 crédit) : la modifier changerait un net juste. Le montant devient simplement **mesurable et affiché**. |
| Le contrôle vit dans la ventilation TVA | c'est l'écran où la déclaration se lit ; un contrôle rangé ailleurs ne serait pas vu au moment de déclarer. |
| Aucun code n'est reconnu hors `AUTOLIQ*` | un code `TVA18` reste une TVA facturée : deux natures, deux comptes. |

## Fichiers touchés

`src/lib/autoliquidation.ts` (nouveau : codes, comptes, état, lignes, synthèse) ·
`src/lib/tvaVentilation.ts` (synthèse + contrôle + `totals.autoliquidee`) ·
`src/lib/actions.ts` (`bookAutoliquidation`, audit `AUTOLIQ`) ·
`src/pages/Tax.tsx` (bloc autoliquidation, bouton « Comptabiliser ») ·
`src/lib/__tests__/autoliquidation.test.ts` (14 tests) ·
`src/lib/__tests__/tvaVentilation.test.ts` (3 tests de branchement).

## Vérifications attendues

`tsc` 0 erreur · `vitest` · build · `check:conflicts` · dossier de démonstration
inchangé (**2 473 332** de TVA nette) et nouveau contrôle `autoliquidation=ok`.
