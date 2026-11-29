# P44 — La liquidation entre dans la liasse (feuille « Liquidation »)

> Prompt exécuté tel quel. Ce document est le prompt **et** le compte rendu.

## Le constat

Après la P43, la liasse et la page Fiscalité calculent **le même** impôt. Mais la
liasse exportée ne le **montrait toujours pas** : le classeur contenait Balance
N-1, Balance N, Compte de résultat, Bilan, TAFIRE, Notes annexes et Contrôles —
et rien sur l'IS. Un utilisateur qui envoyait la liasse à son banquier, ou qui la
déposait, n'y trouvait ni impôt dû, ni reste à payer, ni crédit reportable : ces
montants vivaient uniquement dans la déclaration et sur l'écran Fiscalité.

Et les **acomptes du compte 441** n'étaient pas relus par la liasse : c'était à
l'appelant de les apporter, ce que personne ne faisait.

## La décision

1. **Un module dédié** `src/lib/liasseLiquidation.ts`, indépendant de `liasse.ts`
   (aucune dépendance circulaire), qui transforme une balance en **lignes de
   classeur** :

   | Réf. | Poste | Origine |
   |---|---|---|
   | `CA` | Chiffre d'affaires | crédits 70 − débits 70 |
   | `RC` | Résultat comptable | produits (7, 8) − charges (6), ou celui de la liasse |
   | `D49` / `D50` | Réintégrations / déductions | retraitements saisis |
   | `D51` | Résultat fiscal arrondi au millier | `computeIsFiscal` |
   | `H12` / `H14` | Minimum de perception / IS au taux | `computeIsFiscal` |
   | `H15` | Impôt dû | `computeIsFiscal` |
   | `H18` | Acomptes versés | **débit 441 − crédit 441** (P36), plus de saisie parallèle |
   | `H20` | Crédit d'impôt N-1 | déclaration IS de l'exercice précédent |
   | `H29` / `H30` | Reste à payer / crédit reportable | `computeIsFiscal` |

   Aucun calcul fiscal n'est refait : tout vient de `fiscalite.ts`.

2. **Une feuille « Liquidation »** dans le classeur, avec l'identification du
   dossier (NIF, RCCM, exercice, monnaie) et **deux contrôles** qui doivent
   tomber à zéro :
   - `impôt dû = max(IS calculé, minimum de perception)` ;
   - `impôt dû = reste à payer + acomptes + crédit imputé`.

3. **`exportLiasseXlsx` scindée** en `buildLiasseWorkbook` (le classeur, pur) et
   `exportLiasseXlsx` (classeur + téléchargement) : la feuille devient
   **testable sans navigateur**, et les deux appelants gardent leur signature.

4. **Sur l'écran Liasse**, une carte « Liquidation de l'IS » montre les mêmes
   montants que la feuille — plus de montant calculé mais invisible. Le crédit
   antérieur y est **lu** dans la déclaration IS N-1 du dossier, avec sa phrase
   d'origine quand il s'applique.

## Les mesures

`liasseLiquidationSheet.test.ts` (10 tests) :

- balance équilibrée type dossier de démonstration (CA 20 190 000, charges
  20 669 805, acompte 441 de 520 000) → résultat **−479 805**, minimum **201 900**,
  IS calculé **0**, impôt dû **201 900**, reste **0**, crédit **318 100** ;
- crédit N-1 de 318 100 imputé → reste **0** et crédit reportable **636 200** ;
- réintégration de 700 000 → résultat fiscal **220 000**, IS **59 400**, mais
  impôt dû toujours **201 900** (le minimum reste supérieur) ;
- balance vide → `available: false` et la feuille **écrit le refus** au lieu
  d'un tableau vide ;
- comptes 441 répétés → **agrégés** (300 000 + 220 000 = 520 000) ;
- feuille présente, cellules `CA`, `H15`, `H20`, `H29`, `H30` relues dans le
  classeur produit, **deux contrôles à 0** ;
- les feuilles Bilan, TAFIRE, Notes annexes et Contrôles restent intactes.

## Les vérifications

| Contrôle | Résultat |
|---|---|
| `tsc --noEmit` | 0 erreur |
| `vitest run` | **508/508** (46 fichiers, +10) |
| `npm run build` | 11,77 s |
| `check:conflicts` | 0 marqueur |
| Dossier de démonstration | inchangé (IS dû 201 900, acomptes 520 000, crédit 318 100, TVA nette 2 473 332) |

## Ce qui reste

- La feuille ne porte **aucun montant d'IS antérieur** au-delà du crédit : ni
  déficit reportable, ni acomptes d'exercices antérieurs autres que le solde 441.
- Les **retraitements** (réintégrations/déductions) ne sont pas encore relus
  automatiquement de la collection `fiscalAdjustments` par l'export : l'API les
  accepte, l'écran Liasse ne les transmet pas encore.
- Le barème **DP** et l'IS restent `verified: false` : à confirmer par un
  professionnel.
