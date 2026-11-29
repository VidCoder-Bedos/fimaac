# P57 — L'écran Fiscalité calcule l'IS avec la chaîne complète

> Prompt exécuté tel quel. Défaut trouvé en relisant l'écran après la P55 :
> l'IS affiché ignorait le crédit antérieur et les déficits reportables.

## 1. Le problème

```ts
const is = computeTax("IS", entriesExercice, db.taxRules, { adjustments })!;
```

Trois entrées manquaient à l'appel, alors que la déclaration IS
(`generateIsDeclaration`) et la liasse (`liquidationDossier`) les passent
toutes les trois :

| Entrée | Écran avant | Déclaration | Liasse |
|---|---|---|---|
| Réintégrations / déductions | ✅ | ✅ | ✅ |
| Crédit de l'exercice précédent | ❌ | ✅ | ✅ |
| Déficits reportables | ❌ | ✅ | ✅ |

Conséquence mesurée sur le dossier de démonstration rendu bénéficiaire (vente
exceptionnelle de 5 000 000) et porteur d'une perte antérieure de 900 000 :

| Écran | Impôt dû |
|---|---|
| Fiscalité, **avant** P57 | **1 220 400** |
| Fiscalité, déclaration IS et liasse, après P57 | **977 400** |

Soit **243 000 FCFA** d'écart (27 % des 900 000 de déficit) entre deux écrans du
même produit, pour le même impôt, le même exercice. Le reste à payer divergeait
de la même façon (le crédit de 318 100 n'était pas imputé).

## 2. La décision

L'écran ne compose plus ses entrées : il appelle `liquidationOptionsDossier`
(P53) — la fonction qui lit le crédit N-1, les retraitements de l'exercice et le
chaînage des déficits — puis passe **les trois** au moteur :

```ts
const optionsIs = liquidationOptionsDossier({ exercise, declarations, taxAdjustments });
const is = computeTax("IS", entriesExercice, db.taxRules, {
  adjustments: optionsIs.adjustments,
  creditAnterieur: optionsIs.creditAnterieur,
  deficitsReportables: optionsIs.deficitsReportables,
});
```

Les déclarations du dossier sont désormais lues **une fois** (`useMemo`), et
servent à la fois à l'IS, aux contrôles fiscaux et à l'onglet des déclarations.

## 3. Ce qui est livré

| Fichier | Contenu |
|---|---|
| `src/pages/Tax.tsx` | `optionsIs` (via `liquidationOptionsDossier`), `declarationsSociete` unique, IS calculé avec crédit + déficits |
| `src/lib/__tests__/isEcranCoherent.test.ts` | **5 tests** : écran = déclaration = liasse |

## 4. Mesures attendues (vérifiées par les tests)

| Mesure | Valeur |
|---|---|
| Écran **sans** la chaîne (ancien comportement) | impôt dû **1 220 400** |
| Écran avec la chaîne | impôt dû **977 400**, déficit imputé **900 000** |
| Écart mesuré | **243 000** |
| Déclaration IS générée | impôt dû **977 400**, résultat fiscal **3 620 000** |
| Liasse (`liquidationDossier`) | impôt dû **977 400**, déficit imputé **900 000**, résultat fiscal **3 620 000** |
| Crédit antérieur | **318 100** imputé à l'écran |
| Reste à payer (977 400 − 520 000 d'acomptes − 318 100) | **139 300** à l'écran, dans la déclaration et dans la liasse |
| Crédit reportable | identique des trois côtés |
| Réintégration de 200 000 | impôt dû **1 031 400** (+**54 000**), liasse alignée — jamais comptée deux fois |

## 5. Vérifications exigées avant PR

`npx tsc --noEmit` 0 · `npx vitest run` **624/624 (59 fichiers)** ·
`npm run build` · `npm run check:conflicts` propre · dossier de démonstration
inchangé (impôt dû 201 900, crédit 318 100, TVA 2 473 332, actif = passif
27 960 921).

## 6. Hors périmètre (assumé)

- L'écran n'affiche pas encore la feuille « Liquidation » complète (réf. GUDEF) :
  il montre le détail du moteur IS, la liasse montre les références de cellules.
  Les **montants** sont communs, la présentation ne l'est pas.
- Les acomptes restent lus au compte 441 de l'exercice.
- Pas de comparatif N / N-1 à l'écran.
