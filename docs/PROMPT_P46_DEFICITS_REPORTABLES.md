# P46 — Le déficit fiscal n'est plus perdu

> Prompt exécuté tel quel. Ce document est le prompt **et** le compte rendu.

## Le constat

`generateIsDeclaration` stockait la base comme ceci :

```ts
base: Math.max(0, is.resultatFiscalArrondi),
```

Le dossier de démonstration est **déficitaire** : résultat fiscal −479 000. La
déclaration enregistrait donc `base: 0` — et **rien d'autre**. Le déficit
n'existait plus dans le dossier. L'exercice suivant repartait d'une base pleine :
un bénéfice de 2 520 000 était imposé sur 2 520 000 au lieu de 2 041 000, alors
que la perte antérieure aurait dû l'absorber.

`computeResultatFiscal` (liasse) savait déjà consommer des déficits, mais aucune
déclaration ne les transportait : la fonction n'était appelée nulle part.

## La décision

1. **Le résultat fiscal devient signé** dans la déclaration (`TaxDeclaration.
   resultatFiscal`), et la déclaration porte aussi `deficitImpute` et
   `deficitsReportables` (déficit encore reportable **après** l'exercice).
   `base` reste la base imposable, jamais négative : rien ne casse à la lecture.
2. **Le chaînage vit dans `computeIsFiscal`**, pas dans un écran :

   ```ts
   deficitsReportablesAt(declarations, exercise)  // deficit d'année en année
   ```

   Un déficit s'ajoute l'année où il naît, se consomme **au plus** par les
   bénéfices suivants, et le surplus reste reportable. Le calcul **refait** le
   chaînage au lieu de faire confiance à un champ stocké : une déclaration
   modifiée à la main ne peut pas inventer un déficit.
3. **L'imputation se fait après les retraitements** (`IsOptions.deficitsReportables`),
   jamais avant : un déficit ne s'impute que sur un bénéfice fiscal, pas sur un
   résultat comptable.
4. **La liasse et la déclaration lisent la même chaîne** : `liasseLiquidation`
   accepte `deficitsReportables` et produit les lignes `D52` (imputé) et `D53`
   (restant) ; l'écran Liasse les relit dans les déclarations IS du dossier, avec
   une phrase d'explication ; la déclaration ajoute deux lignes stables à son
   breakdown.

## Les mesures

`deficitsFiscaux.test.ts` (14 tests) :

| Cas | Résultat |
|---|---|
| 2023 −1 000 000 · 2024 +400 000 · 2025 −200 000 | report 2026 = **800 000** ; 2025 = 600 000 ; 2024 = 1 000 000 |
| −500 000 puis +900 000 | report **0** |
| exercice postérieur ou égal à la cible | ignoré |
| déclarations d'avant la P46 (`base` seule) | repli sans invention de déficit |
| libellé illisible (« TVA janvier ») | ignoré |
| tableau dans le désordre | chaînage chronologique correct |
| base 2 520 195, déficit 2 000 000 | imputé 2 000 000, base **520 000**, IS **140 400** |
| exercice déficitaire | imputé **0**, déficit **intact**, minimum **201 900** toujours dû |
| déficit 1 000 000 > bénéfice 300 000 | imputé 300 000, restant **700 000**, IS **0** |
| retraitement 3 000 000 puis déficit 2 000 000 | imputation **après** retraitements (520 195) |
| aucun déficit | comportement inchangé (IS 237 330) |
| liasse | lignes `D52` / `D53` cohérentes, base nulle quand le déficit absorbe tout |
| déclaration réelle (seed) | 2026 : `resultatFiscal` **−479 000**, `base` 0, report 0 → 2027 : déficit **479 000** relu, imputé 0 (exercice déficitaire), report 479 000 |

## Les vérifications

| Contrôle | Résultat |
|---|---|
| `tsc --noEmit` | 0 erreur |
| `vitest run` | **528/528** (48 fichiers, +14) |
| `npm run build` | 12,22 s |
| `check:conflicts` | 0 marqueur |
| Dossier de démonstration | inchangé : IS dû 201 900, acomptes 520 000, reste 0, crédit 318 100, TVA nette 2 473 332 |

## Ce qui reste

- Le report déficitaire n'a **pas de limite d'ancienneté** paramétrée (le CGI
  peut en fixer une) : à confirmer par un professionnel.
- Les déficits ne sont pas encore **détaillés par exercice d'origine** dans
  l'écran (un seul montant cumulé) ; la liasse porte le cumul, pas la chronologie.
- L'IS et le barème DP restent `verified: false`.
