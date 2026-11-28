# PROMPT — Lot 38 : la TVA se ventile à la ligne

> Prompt rédigé **avant** exécution, exécuté immédiatement.

## Contexte constaté (registre, point 9)

La PR #19 avait ventilé la TVA par taux (18 %, 9 %, exonéré). Le registre
portait le reste, mot pour mot : « **ventilation à la ligne** (une facture
mêlant deux taux est aujourd'hui signalée, pas éclatée) ».

Le code le disait lui-même, en toutes lettres :

```ts
if (distinct.length > 1) mixedRate.push(entry.number);
rate = distinct[0];          // ← toute la facture tombe dans la 1re tranche
```

Une facture de 150 000 HT dont 100 000 à 18 % et 50 000 à 9 % était donc
déclarée **150 000 à 18 %** : TVA théorique 27 000 pour 22 500 comptabilisés,
soit un écart de **−4 500** sur la déclaration, et **0** en base à 9 %.

## Spécification

| # | Exigence | Traduction |
|---|---|---|
| 1 | Éclatement réel | une facture à plusieurs taux alimente **une tranche par taux**, base et TVA lues ligne à ligne |
| 2 | Aucune perte | la somme des tranches vaut **exactement** le total de la facture, au centime (l'arrondi va à la dernière tranche) |
| 3 | Restes sans code | une base ou une TVA sans code se répartit **au prorata** (TVA théorique de chaque tranche, à défaut des bases) — et la répartition est signalée comme déduite |
| 4 | Exonération comprise | un taux à 0 % (EXO) est une tranche comme une autre |
| 5 | Non-régression | une facture à **un seul** taux suit exactement le chemin d'avant (code → taux effectif → exonération constatée) |
| 6 | Contrôle honnête | « Factures à plusieurs taux » dit combien ont été éclatées, et distingue celles dont une part a été **déduite** faute de code |
| 7 | Mesure | le dossier de démonstration doit donner les mêmes totaux qu'avant (20 190 000 / 3 634 200 / net 2 473 332) |

## Décisions

| Décision | Raison |
|---|---|
| Éclatement **par ligne**, pas par facture | c'est la ligne d'écriture qui porte le code taxe ; la facture, elle, ne porte rien. |
| Prorata de la **TVA théorique** avant celui des bases | sur 100 000 @18 % + 50 000 @9 %, le prorata des bases donnerait 15 000 / 7 500 (faux) ; celui des TVA théoriques redonne 18 000 / 4 500 (juste). |
| Les restes ne sont **jamais silencieux** | si une part a été déduite, la tranche le compte (`inferred`) et le contrôle passe en `warning` : la répartition cesse d'être opposable. |
| Chemin mono-taux **inchangé** | une facture simple ne doit pas changer de résultat à cause d'un lot sur les factures mixtes ; les 12 tests antérieurs devaient rester verts (un seul a été réécrit, parce que son objet même change : il attendait un `warning` là où l'éclatement réussit). |

## Ce qui n'est pas fait, et qui est dit

L'**autoliquidation** des achats intracommunautaires (TVA due = TVA déductible,
sans flux de trésorerie) reste à faire : elle demande de créer les deux lignes
de TVA, donc de toucher la saisie d'écriture — un autre lot, pas une ligne.

## Fichiers touchés

`src/lib/tvaVentilation.ts` (éclatement par ligne, `splitUncoded`) ·
`src/pages/Tax.tsx` (la phrase dit désormais ce qui se passe) ·
`src/lib/__tests__/tvaVentilation.test.ts` (5 nouveaux tests, 1 réécrit).

## Vérifications attendues

`tsc` 0 erreur · `vitest` · build · `check:conflicts` · ventilation du dossier de
démonstration **inchangée**.
