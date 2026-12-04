# P178 — Un seuil fiscal n'est pas une constante du code

> Reste nommé depuis la P61 et la P63, remonté par le registre (section 5) :
> « le seuil de la trimestrialité (27 bis) et la durée de report des déficits
> (27 ter) sont des constantes, paramétrables seulement par le code ».

## Le défaut, mesuré

| Seuil | Où il vit | Comment on le change |
|---|---|---|
| Seuil de CA de la trimestrialité TVA | `SEUIL_TRIMESTRIEL_DEFAUT = 50_000_000` (`tvaPeriodicite.ts`) | **nulle part** — une option `seuil?` existe, aucun écran ne la passe |
| Durée de report des déficits | `REPORT_DEFICIT_ANNEES_DEFAUT = 5` (`fiscalite.ts`) | **nulle part** — `deficitsReportablesAt` accepte `limiteAnnees`, `generateIsDeclaration` ne la passe pas |

Les deux valeurs sont pourtant des **données fiscales** : elles changent par la loi,
pas par une livraison. Et elles ne portent ni source, ni date, ni état de
vérification — alors que le registre des règles, lui, porte les trois depuis la
P154, la P172 et la P177.

Conséquence mesurable : un cabinet qui obtient du fisc un seuil différent ne peut
rien faire d'autre que demander une modification du logiciel.

## La règle

> **Un seuil fiscal s'attache à la règle qui le porte, s'y règle à l'écran, et se
> trace — le défaut du code n'est qu'un repli nommé.**

- `TaxRuleRef` porte deux paramètres optionnels : `seuilTvaTrimestrielle`
  (règle TVA) et `reportDeficitAnnees` (règle IS) ;
- `parametrerRegle(id, patch)` : règle inconnue → refus ; paramètre qui ne
  concerne pas ce code → refus nommé ; valeur non finie, nulle ou négative →
  refus ; durée non entière ou hors 1–30 ans → refus ; `null` → retour au
  **défaut**, et la trace le dit ; valeur identique → rien à écrire, rien à
  tracer ; sinon `TAX_RULE_PARAM` avec l'avant et l'après ;
- la recommandation de périodicité dit d'où vient le seuil : « seuil du
  registre » ou « seuil par défaut (non vérifié) » ;
- la déclaration d'IS utilise la durée de report de **sa** règle quand elle
  existe, sinon le défaut ;
- l'écran de la règle montre le champ qui la concerne, avec sa valeur ou son
  défaut, et l'enregistre ;
- le registre de démonstration **ne porte aucun paramètre** : la démonstration
  montre donc le repli, et l'écran le dit (« valeur par défaut »).

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/types.ts` | `seuilTvaTrimestrielle?`, `reportDeficitAnnees?` |
| `src/lib/seuilsFiscaux.ts` | `SEUIL_TVA_DEFAUT`, `REPORT_DEFICIT_DEFAUT`, `validerParametreRegle`, `phraseParametre` |
| `src/lib/tvaPeriodicite.ts` | `origine` du seuil (`registre` / `defaut`) dans le message |
| `src/lib/actions.ts` | `parametrerRegle` + IS déclaré avec la durée de sa règle |
| `src/pages/Tax.tsx` | champ par code + enregistrement + provenance du seuil |
| `src/lib/__tests__/seuilsRegistre.test.ts` | 11 tests |

## Mesures attendues

| Cas | Attendu |
|---|---|
| seuil posé sur la TVA | `60 000 000` écrit, **1** trace « seuil de trimestrialité : 50000000 (défaut) → 60000000 FCFA » |
| seuil posé sur l'IS | refusé (paramètre qui ne concerne pas ce code) |
| durée `0`, `-3`, `2.5`, `31` | refusés, valeur intacte, **0** trace |
| `null` | retour au défaut, trace « … → valeur par défaut (5 ans) » |
| même valeur | **0** trace |
| seuil du registre | la recommandation le dit : « seuil du registre » |
| sans seuil | « seuil par défaut (non vérifié) » |
| durée de sa règle | la déclaration d'IS impute les déficits sur cette fenêtre |
