# P45 — Les retraitements fiscaux entrent dans la liasse

> Prompt exécuté tel quel. Ce document est le prompt **et** le compte rendu.

## Le constat

La P44 avait laissé une asymétrie assumée : la feuille « Liquidation » acceptait
des réintégrations et déductions, mais l'écran Liasse ne les transmettait pas.
La déclaration IS, elle, les lisait dans `taxAdjustments` via
`fiscalAdjustmentsFor` (privée dans `actions.ts`) :

```
déclaration IS 2026 : taxAdjustments → résultat fiscal → impôt dû
feuille Liquidation  : aucun retraitement → base = résultat comptable
```

Une réintégration de 700 000 FCFA modifiait donc la base de la déclaration sans
modifier celle du classeur envoyé au banquier. C'est le même défaut que la P43,
un cran plus loin : la formule est unique, mais **les données d'entrée ne
l'étaient pas**.

## La décision

**Une seule lecture des retraitements**, exportée par `fiscalite.ts` :

```ts
export function adjustmentsForExercise(list, exercise): FiscalAdjustments {
  return {
    reintegrations: totalAdjustments(list, "reintegration", exercise),
    deductions: totalAdjustments(list, "deduction", exercise),
  };
}
```

- `actions.ts` : `fiscalAdjustmentsFor` **délègue** (le filtre société reste chez
  lui, le filtre exercice et la borne à zéro sont partagés).
- Écran Liasse : `adjustmentsForExercise(db.taxAdjustments…)` calculé une fois,
  transmis à la carte **et** à `exportLiasseXlsx`.
- La carte « Liquidation de l'IS » affiche désormais le **résultat comptable**,
  les **réintégrations** et les **déductions** quand ils existent, puis la base
  arrondie — plus de montant intermédiaire invisible.

## Les mesures

`liasseRetraitements.test.ts` (6 tests) :

| Cas | Résultat |
|---|---|
| liste de 4 retraitements, exercice 2026 | réintégrations **700 000**, déductions **50 000** (l'exercice 2025 est ignoré) |
| exercice 2025 | **149 000** / 0 |
| montant négatif saisi (-80 000) | **0** — le retraitement n'est jamais inversé |
| exercice sans retraitement | `EMPTY_ADJUSTMENTS` |
| feuille Liquidation, dossier de démonstration | base **170 000** (au lieu de −479 000), IS **45 900**, impôt dû **201 900** (minimum toujours supérieur) |
| réintégration de 3 000 000 | base **2 520 000**, IS et impôt dû **680 400**, reste à payer **160 400** |
| égalité avec `computeIsFiscal` et avec `computeLiquidationIS` | impôt dû, reste et crédit **identiques** |

## Les vérifications

| Contrôle | Résultat |
|---|---|
| `tsc --noEmit` | 0 erreur |
| `vitest run` | **514/514** (47 fichiers, +6) |
| `npm run build` | 11,72 s |
| `check:conflicts` | 0 marqueur |
| Dossier de démonstration | inchangé (IS dû 201 900, TVA nette 2 473 332) |

## Ce qui reste

- La feuille ne porte ni **déficits reportables** ni **acomptes antérieurs**
  autres que le solde du 441 : `computeResultatFiscal` sait les consommer, la
  liasse ne les lui transmet pas encore.
- Les **charges non justifiées** n'ont toujours aucun compte dédié : la
  réintégration reste une saisie manuelle.
- L'IS et le barème DP restent `verified: false` : à confirmer par un
  professionnel.
