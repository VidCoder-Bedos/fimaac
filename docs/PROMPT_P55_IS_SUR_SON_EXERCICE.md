# P55 — La déclaration IS porte sur son exercice

> Prompt exécuté tel quel. Défaut trouvé pendant l'audit de la P54 : la
> déclaration IS était calculée sur **toutes** les écritures du dossier.

## 1. Le problème

`generateIsDeclaration(companyId, exercise)` filtrait les retraitements par
exercice, mais **pas les écritures** :

```ts
const entries = db.entries.filter((e) => e.companyId === companyId); // tout l'historique
const res = computeTax("IS", entries, db.taxRules, { adjustments, creditAnterieur, deficitsReportables });
```

Conséquence mesurée sur le dossier de démonstration (102 écritures, toutes en
2026) : demander la déclaration **2025** produisait

```
Exercice 2025 · résultat fiscal −479 000 · base 0 · impôt dû 201 900
```

c'est-à-dire la perte, les acomptes (520 000) et le chiffre d'affaires (20 190 000)
de 2026, rangés sous le millésime 2025. L'écran Fiscalité faisait la même chose :
il laissait choisir un exercice pour les retraitements, puis affichait l'IS de
tout l'historique.

Deux tests existants s'appuyaient sur ce cumul (un « exercice suivant » déclaré
avec les acomptes de l'exercice précédent, crédit reportable 636 200) : ils sont
réécrits avec des exercices réellement séparés.

## 2. La décision

1. **Une seule définition de l'exercice** : `entriesForExercise(entries, exercise)`
   dans `periods.ts`, comparant l'**année exacte** (4 chiffres — `« 202 »` ne
   ramasse pas 2026). Elle remplace les filtres recopiés de `fiscalCoherence.ts`
   et alimente la déclaration IS **et** l'écran Fiscalité.
2. **Une déclaration sur un exercice vide est refusée**, avec un message qui dit
   pourquoi : « Aucune écriture sur l'exercice N : la déclaration IS ne peut pas
   être établie. Aucun montant n'est inventé. » Rien n'est créé, rien n'est
   complété par le forfait du minimum de perception sur un CA qui n'existe pas.
3. **L'écran prévient** : exercice sans écriture → bandeau ambre « l'impôt
   affiché ne vient que du minimum de perception, et la déclaration sera refusée ».
4. **L'audit dit la base du calcul** : « sur N écriture(s) de l'exercice ».

## 3. Ce qui est livré

| Fichier | Contenu |
|---|---|
| `src/lib/periods.ts` | `entriesForExercise` (année exacte) |
| `src/lib/actions.ts` | `generateIsDeclaration` bornée à l'exercice, refus explicite sur exercice vide, audit avec le nombre d'écritures |
| `src/pages/Tax.tsx` | IS calculé sur `entriesExercice`, bandeau sur exercice vide |
| `src/lib/fiscalCoherence.ts` | utilise la définition unique (plus de filtre recopié) |
| `src/lib/__tests__/isExercice.test.ts` | **6 tests** |
| `src/lib/__tests__/declarations.test.ts`, `deficitsFiscaux.test.ts` | réécrits sur des exercices séparés |

## 4. Mesures attendues (vérifiées par les tests)

| Mesure | Valeur |
|---|---|
| Déclaration 2025 sur un dossier tenu en 2026 | **refusée** : « Aucune écriture sur l'exercice 2025 » ; aucune déclaration créée |
| Filtre d'exercice | `« 2026 »` → 1 écriture sur 2 ; `« 202 »` → **0** (jamais un préfixe partiel) |
| Exercice 2026 (démo) | résultat fiscal **−479 000**, reste à payer **0**, crédit reportable **318 100** — inchangé |
| Exercice 2025 avec une vente de 10 000 000 | produits **10 000 000** (et non 30 190 000), résultat fiscal **10 000 000**, IS dû **2 700 000**, acomptes **0**, reste à payer **2 700 000** |
| Chaînage des déficits sur un vrai N+1 | déficit imputé **479 000**, résultat fiscal **2 521 000**, IS dû **680 670**, crédit N imputé 318 100 → reste **362 570** |
| Audit | « IS 2025 généré **sur 1 écriture(s) de l'exercice** » |
| Écran, exercice vide | `computeTax` = **20 000** (forfait) et la déclaration est refusée : le bandeau le dit |

## 5. Vérifications exigées avant PR

`npx tsc --noEmit` 0 · `npx vitest run` **611/611 (57 fichiers)** ·
`npm run build` · `npm run check:conflicts` propre · dossier de démonstration
inchangé (IS dû 201 900, crédit 318 100, TVA 2 473 332, actif = passif = 27 960 921).

## 6. Hors périmètre (assumé)

- L'exercice reste identifié par son **année de rattachement** (convention déjà
  utilisée par les périodes, les mois, les trimestres, le FEC) : un exercice
  décalé (juillet → juin) n'est toujours pas modélisé.
- Pas de déclaration « néant » explicite : l'exercice vide est refusé, pas
  requalifié.
- Les acomptes restent lus au compte 441 de l'exercice (aucune saisie parallèle).
