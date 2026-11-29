# P47 — La déclaration TVA porte enfin sur sa période

> Prompt exécuté tel quel. Ce document est le prompt **et** le compte rendu.

## Le constat

`generateTvaDeclaration(companyId, period)` recevait une période… et ne s'en
servait que pour le **libellé** et l'échéance :

```ts
const entries = db.entries.filter((e) => e.companyId === companyId);  // tout l'exercice
const res = computeTax("TVA", entries, db.taxRules, { creditAnterieur }); // tout l'exercice
```

Conséquences mesurées sur le dossier de démonstration :

- une déclaration « novembre 2026 » déclarait **2 473 332** — la TVA des douze
  mois, sous un libellé mensuel ;
- décembre re-déclarait **la même** TVA : deux dépôts pour un seul impôt ;
- l'écran Fiscalité disait « TVA du mois » et affichait la même somme annuelle ;
- la chaîne de crédit (P39) ne fonctionnait que parce que les tests retiraient
  l'écriture du mois précédent à la main.

## La décision

**Une période = des écritures.** Le filtre vit dans `periods.ts`, au même endroit
que la résolution d'exercice, et sert aux deux lectures :

```ts
entriesForMonth(entries, year, month)  // préfixe AAAA-MM sur la date comptable
```

- `generateTvaDeclaration` calcule `computeTax` **et** `ventilateVat` sur ce
  sous-ensemble ; l'audit dit combien d'écritures la période contient.
- Un mois sans écriture produit une déclaration **« néant »** explicitement
  décrite dans le breakdown (`Aucune écriture comptabilisée sur …`), jamais un
  zéro muet.
- L'écran Fiscalité reçoit un **sélecteur de mois** : carte TVA, grille de TVA,
  ventilation par taux et boutons de génération portent tous sur le mois affiché,
  et le crédit de la période précédente y est imputé comme dans la déclaration.

## Les mesures

`tvaPeriode.test.ts` (9 tests) :

| Cas | Résultat |
|---|---|
| douze déclarations de l'exercice | somme = **2 473 332**, exactement la TVA annuelle du dossier — ni perte ni doublon |
| janvier | **274 686** à payer, base **2 290 000** (le mois, pas l'année) |
| mars (créditeur) | 0 à payer, crédit **339 847** |
| avril (impute mars) | crédit antérieur **339 847**, 0 à payer, crédit **107 635** |
| mai 2031 (aucune écriture) | déclaration nulle + ligne « Aucune écriture comptabilisée » |
| bornes du filtre | 31/01 et 01/01 dans janvier, 31/12/2025 hors janvier 2026, date vide ignorée |
| écran vs déclaration | `computeTax` sur le mois = montant **et** base de la déclaration |
| audit | contient « écriture(s) de la période » |

Deux tests antérieurs ont été **réécrits** parce qu'ils verrouillaient le défaut :
`declarations.test.ts` (janvier 274 686 au lieu de 2 473 332) et la chaîne de
`creditTva.test.ts` (juin 4 767 841 de crédit avec l'achat exceptionnel, juillet
183 423 de net consommé, août 179 383 de plus).

## Les vérifications

| Contrôle | Résultat |
|---|---|
| `tsc --noEmit` | 0 erreur |
| `vitest run` | **537/537** (49 fichiers, +9) |
| `npm run build` | 8,89 s |
| `check:conflicts` | 0 marqueur |
| Dossier de démonstration | TVA annuelle **2 473 332** inchangée, désormais **décomposable** en douze déclarations |

## Ce qui reste

- La **périodicité trimestrielle** n'existe pas : la déclaration est mensuelle
  (le régime et sa périodicité ne sont pas paramétrés).
- Le filtre lit la **date comptable** ; il ne vérifie pas que la pièce appartient
  à une période ouverte de l'exercice (c'est le rôle de `resolveAccountingDate`
  à la saisie).
- Les **taux** TVA et le barème restent `verified: false`.
