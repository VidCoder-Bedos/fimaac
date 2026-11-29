# P54 — Une déclaration TVA trimestrielle dit ses trois mois

> Prompt exécuté tel quel. Suite directe de la P48 (le trimestre est devenu une
> périodicité réelle) : la déclaration produite restait un agrégat muet.

## 1. Le problème

Depuis la P48, un dossier trimestriel dépose `T1 2026` au lieu de trois
déclarations mensuelles — mais la déclaration ne contient que deux nombres :

```
T1 2026 · base 5 230 000 · TVA 605 700
```

Rien n'indique que janvier apporte 2 290 000 et 274 686, février 1 430 000,
mars 1 510 000. Trois conséquences :

1. Devant l'administration, une TVA trimestrielle agrégée ne s'explique pas.
2. Le client ne peut pas rapprocher la déclaration de ses propres mois.
3. Une erreur de saisie sur un seul mois est invisible : elle disparaît dans la
   somme, et le contrôle `tva-somme` (P50) ne la voit pas non plus (il compare
   le total trimestriel au total trimestriel).

## 2. La décision

Pour une période trimestrielle, le `breakdown` de la déclaration porte, **avant**
la ventilation par taux :

- `Base HT — janvier 2026` / `TVA nette — janvier 2026`, idem février et mars ;
- une ligne de contrôle `Contrôle trimestre : Σ TVA nette des mois − TVA nette
  du trimestre`, qui doit valoir **0** (elle mesure la cohérence, elle ne la
  suppose pas) ;
- puis les lignes existantes (ventilation 18 / 9 / exonéré, collectée,
  déductible, crédit reporté, TVA à reverser, crédit à reporter).

Chaque mois est calculé par **le même moteur** (`computeTax("TVA", …)`, donc
`computeTvaFiscal`) sur les écritures du mois, **sans crédit antérieur** : le
crédit s'impute une seule fois, au trimestre. La TVA nette mensuelle est donc
une vraie TVA nette (collectée − déductible réelle du mois), pas 18 % du CA.

Rien n'est recalculé ailleurs : les montants mensuels viennent du même
`fiscalBaseFromMoves` que la liasse et le contrôle fiscal.

L'écran Fiscalité affiche enfin ce détail : chaque déclaration générée a un
bouton « Détail » qui déplie ses lignes (les trois mois pour un trimestre).

## 3. Ce qui est livré

| Fichier | Contenu |
|---|---|
| `src/lib/actions.ts` | `generateTvaDeclaration` : `detailMois`, `lignesMois`, `ligneControle` (uniquement si `tvaPeriodicity === "trimestrielle"`) |
| `src/pages/Tax.tsx` | bouton « Détail » / « Masquer » par déclaration, liste des lignes, contrôle à zéro en vert |
| `src/lib/__tests__/tvaTrimestreDetail.test.ts` | **6 tests** |

## 4. Mesures attendues (vérifiées par les tests)

| Mesure | Valeur |
|---|---|
| Base HT janvier / février / mars | **2 290 000** / **1 430 000** / **1 510 000** |
| TVA nette janvier | **274 686** (collectée 412 200 − déductible 137 514) |
| Σ TVA nette des trois mois | **= TVA nette du trimestre**, exactement |
| Ligne de contrôle trimestre | **0** |
| Σ bases mensuelles | **5 230 000** = `base` de la déclaration |
| Quatre trimestres (détail compris) | **2 473 332** — TVA annuelle inchangée |
| Mois créditeur (achat 10 000 000 en mars) | TVA nette de mars **< −1 500 000**, contrôle toujours **0**, trimestre **créditeur** (à reverser 0, crédit à reporter > 0) |
| Déclaration mensuelle | **aucune** ligne `Base HT — mois` ni ligne de contrôle |
| Libellés | noms de mois français (« janvier 2026 »), jamais un index |

## 5. Vérifications exigées avant PR

`npx tsc --noEmit` 0 · `npx vitest run` **605/605 (56 fichiers)** ·
`npm run build` · `npm run check:conflicts` propre · dossier de démonstration
inchangé (TVA annuelle 2 473 332, IS dû 201 900, actif = passif = 27 960 921).

## 6. Hors périmètre (assumé)

- Pas de détail mensuel pour les déclarations **déjà générées** : le breakdown
  est figé au moment du dépôt (comportement voulu — une déclaration déposée ne
  se réécrit pas).
- Pas de détail par jour ni par journal : le mois est l'unité déclarative.
- L'IS ne reçoit pas d'équivalent (sa période est l'exercice).
