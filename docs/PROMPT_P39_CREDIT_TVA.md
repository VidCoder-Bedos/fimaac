# PROMPT — Lot 43 : le crédit de TVA passe d'un mois à l'autre

> Prompt rédigé **avant** exécution, exécuté immédiatement.

## Contexte constaté

`computeTvaFiscal` calcule depuis la P0-2 un crédit de TVA et sait l'imputer
(`creditAnterieur`, `creditReporte`). Le breakdown de la déclaration porte même
la ligne « Crédit de TVA à reporter ». Mais **rien ne transportait ce crédit** :

- `generateTvaDeclaration` appelait `computeTax("TVA", entries, rules)` **sans**
  crédit antérieur ;
- aucune déclaration ne relisait la précédente ;
- le champ `creditReporte` calculé à l'écran n'était stocké nulle part.

Conséquence : un crédit de TVA constaté en juin disparaissait en juillet. Le
contribuable payait un mois ce qu'il n'avait pas à payer — exactement le défaut
symétrique de la P36 sur l'IS.

## Spécification

| # | Exigence | Traduction |
|---|---|---|
| 1 | Le crédit est une **donnée** de la déclaration | `TaxDeclaration.creditAnterieur` / `creditReporte`, optionnels (rétro-compatibles) |
| 2 | La période précédente se nomme sans ambiguïté | `tvaPeriodLabel(year, month)` (même format que l'écran : « juin 2026 ») et `previousMonth()` qui enjambe le 1ᵉʳ janvier |
| 3 | La déclaration impute, puis constate | `generateTvaDeclaration(companyId, period?)` relit le crédit du mois précédent, le passe à `computeTax`, et stocke les deux valeurs |
| 4 | Rétro-compatibilité | une déclaration antérieure sans champ structuré se relit dans sa ligne « Crédit de TVA à reporter » |
| 5 | Une période explicite | `period` permet de déclarer un mois donné — indispensable pour tester la chaîne, utile pour un dépôt tardif |
| 6 | Chaque euro imputé une seule fois | le crédit reporté d'un mois est consommé par le suivant, jamais dupliqué |
| 7 | Deux impôts, un même mécanisme | l'IS (P36) lit désormais aussi le champ structuré, avec repli sur le breakdown |

## Décisions

| Décision | Raison |
|---|---|
| Deux champs structurés plutôt qu'une relecture de libellé | un libellé est un texte d'affichage ; un montant reporté est une donnée comptable. Le breakdown reste lu en repli pour les déclarations déjà émises. |
| `previousMonth` plutôt que `-1 mois` sur un `Date` | le calcul par `Date` dépend du jour du mois (31 mars − 1 mois = 3 mars) ; ici on ne manipule que (année, mois). |
| Le crédit s'impute **avant** de comparer | `net = collectée − déductible − crédit` : c'est l'ordre du formulaire de déclaration, et c'est ce qui évite de payer. |
| `aPayer = max(0, net)` conservé | un crédit n'est jamais un « montant négatif à payer » ; il devient un report. |
| La période est un paramètre, pas une variable globale | le test doit pouvoir déclarer juin puis juillet ; un cabinet doit pouvoir régulariser un mois passé. |
| L'audit nomme les deux montants | `GEN_TVA` dit désormais « crédit antérieur imputé X · crédit reportable Y » : une déclaration qui ne paie rien doit s'expliquer. |

## Fichiers touchés

`src/lib/types.ts` (`TaxDeclaration.creditAnterieur/creditReporte`) ·
`src/lib/actions.ts` (`tvaPeriodLabel`, `previousMonth`, `tvaCreditReporte`,
`generateTvaDeclaration(companyId, period?)`, IS lit le champ structuré) ·
`src/pages/Tax.tsx` (bandeau « crédit de la période précédente imputé ») ·
`src/lib/__tests__/creditTva.test.ts` (nouveau, 9 tests).

## Vérifications attendues

`tsc` 0 erreur · `vitest` complet · build · `check:conflicts` · dossier de
démonstration inchangé (TVA nette **2 473 332**, aucune déclaration antérieure
donc crédit 0). Chaîne mesurée : juin créditeur **2 526 668** → juillet 0 à
payer, report **53 336** → août **2 419 996** à payer.
