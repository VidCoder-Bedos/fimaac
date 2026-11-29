# P53 — Une seule composition de la liquidation, pour les trois écrans

> Prompt exécuté tel quel. Suite de la P44 (la liquidation entre dans la
> liasse), P45 (les retraitements) et P46 (les déficits) — qui avaient branché
> les données fiscales **dans un seul écran**.

## 1. Le problème

Trois écrans exportent ou affichent la liasse. Deux composaient les options de
liquidation chacun de leur côté, le troisième pas du tout :

| Écran | Crédit N-1 | Retraitements | Déficits | Résultat |
|---|---|---|---|---|
| `Liasse.tsx` (page Liasse) | lus en propre (3 `useMemo`) | lus en propre | lus en propre | feuille « Liquidation » complète |
| `fiscalCoherence.ts` (contrôles) | recopiés en propre | recopiés | recopiés | même valeurs, **troisième copie** |
| `StatementsWorkshop.tsx` (atelier) | **rien** | **rien** | **rien** | IS dû juste, crédit reportable faux |

Mesure de l'écart, sur la balance de démonstration (CA 20 190 000, acompte 441
de 520 000) et une déclaration IS N-1 portant 318 100 de crédit :

| Cellule de la feuille « Liquidation » | Page Liasse | Atelier **avant** P53 |
|---|---|---|
| H15 — IS dû | 201 900 | 201 900 |
| H20 — crédit antérieur imputé | 318 100 | **0** |
| H30 — crédit reportable | 636 200 | **318 100** |

Deux feuilles, une seule balance, 318 100 FCFA d'écart sur le crédit reportable.
C'est exactement le défaut que le dépôt interdit : la même grandeur calculée
deux fois.

## 2. La décision

La composition devient **une fonction**, dans le module qui possède déjà la
liquidation (`liasseLiquidation.ts`, P44) :

- `liquidationOptionsDossier({ exercise, declarations, taxAdjustments })` →
  `{ creditAnterieur, adjustments, deficitsReportables }`, c'est-à-dire :
  le crédit de la déclaration IS « Exercice N-1 » uniquement, les
  réintégrations / déductions de l'exercice, et le chaînage des déficits
  antérieurs (`deficitsReportablesAt`).
- `liquidationDossier(rows, ctx)` → la `LiasseLiquidation` complète
  (`buildLiasseLiquidation` + les options précédentes).

Les trois appelants passent par là, sans exception :

| Appelant | Avant | Après |
|---|---|---|
| `Liasse.tsx` | 3 `useMemo` + assemblage | `liquidationOptionsDossier` (1 `useMemo`) |
| `fiscalCoherence.ts` | 6 lignes recopiées | `liquidationDossier(...)` |
| `StatementsWorkshop.tsx` | `exportLiasseXlsx(...)` sans options | `exportLiasseXlsx(..., { liquidation })` |

## 3. Ce qui est livré

| Fichier | Contenu |
|---|---|
| `src/lib/liasseLiquidation.ts` | `DossierLiquidationContext`, `liquidationOptionsDossier`, `liquidationDossier` |
| `src/lib/fiscalCoherence.ts` | la composition locale disparaît ; `liquidationDossier` remplace 6 lignes (imports `adjustmentsForExercise`/`buildLiasseLiquidation` retirés) |
| `src/pages/Liasse.tsx` | une seule source d'options (crédit N-1, retraitements, déficits), réutilisée par l'affichage **et** l'export |
| `src/pages/StatementsWorkshop.tsx` | la liasse exportée depuis l'atelier porte la liquidation du dossier |
| `src/lib/__tests__/liquidationDossier.test.ts` | **9 tests** |

## 4. Mesures attendues (vérifiées par les tests)

| Mesure | Valeur |
|---|---|
| Crédit lu dans `Exercice N-1` | **318 100** |
| Crédit d'un exercice N-2 (500 000) | **ignoré** → 0 |
| Retraitements bornés à l'exercice | réintégration 700 000 retenue, celle de N-1 ignorée ; résultat fiscal **220 000**, IS calculé **59 400**, IS dû **201 900** |
| Déficit né d'un exercice déficitaire (−900 000) | reportable **900 000**, imputé **0** (exercice en perte), restant **900 000**, minimum de perception **201 900** |
| Dossier vierge | `liquidationDossier` ≡ `buildLiasseLiquidation` (égalité stricte) : IS dû 201 900, crédit reportable 318 100 |
| Feuille « Liquidation » avec composition | H15 **201 900**, H20 **318 100**, H30 **636 200** |
| Feuille « Liquidation » sans composition | H15 201 900, H20 **0**, H30 **318 100** (l'écart mesuré : 318 100) |
| Page Liasse vs atelier, même balance | cellules **identiques** |
| Contrôles fiscaux du dossier de démonstration | IS dû **201 900**, crédit **318 100**, constat informatif citant 201900 |

## 5. Vérifications exigées avant PR

`npx tsc --noEmit` 0 · `npx vitest run` **599/599 (55 fichiers)** ·
`npm run build` · `npm run check:conflicts` propre · dossier de démonstration
inchangé (actif = passif = 27 960 921, CA 20 190 000, IS dû 201 900, TVA
annuelle 2 473 332, FEC 102 écritures / 80 951 571,00).

## 6. Hors périmètre (assumé)

- L'atelier d'états travaille sur une balance importée : il ne recalcule pas les
  écritures, seulement la liquidation qui en découle.
- Pas de saisie manuelle du crédit N-1 dans l'atelier : il vient du dossier.
- La feuille « Résultat fiscal » du classeur n'est pas encore branchée sur les
  retraitements détaillés (seule la ligne D49 les porte).
