# P182 — Le cabinet rejoue la règle du dossier, pas la première trouvée

> Reste nommé par le journal de la P181 : « le cabinet ne lit pas encore la règle
> TVA dossier par dossier (`tauxTva` reste la première trouvée) ».

## Le défaut, mesuré

`Financials.tsx` (vue cabinet) composait **un** taux pour tous les dossiers :

```ts
const tauxTva = db.taxRules.find((r) => r.code === "TVA")?.rate ?? 18;
```

`find` rend la **première** règle du code, sans regarder le régime du dossier, ni
la catégorie, ni la date. Depuis la P179, le registre peut porter plusieurs
versions d'une même règle : la seconde n'est jamais lue.

Mesure, règle TVA versionnée à 20 % au 2027-01-01 :

```
resolveTaxRule(exercice 2027)          → 20 %   (ce que lit le dossier)
db.taxRules.find(r => r.code === "TVA") → 18 %   (ce que lisait le cabinet)
```

Le cabinet recalculait donc la TVA 2027 à 18 % et annonçait un écart sur des
déclarations justes — le pire des contrôles : un faux positif qui apprend à
ignorer l'alerte.

## La règle

> **Chaque dossier se contrôle avec sa règle : son régime, sa catégorie, son
> exercice — et le contrôle dit le taux qu'il a utilisé.**

- `tauxTvaDuDossier(rules, profile, exercise, dateFin)` : `resolveTaxRule` de
  l'exercice, au 31/12 (ou aux bornes réelles d'un exercice décalé) ; rend le
  taux, la règle, sa date, son état de vérification et le caractère indicatif ;
- sans aucune règle : `18 %`, **hypothèse de travail**, et la phrase le dit ;
- `phraseTaux` : « 20 % (règle du 2027-01-01, vérifiée) », « 18 % (règle du
  2026-01-01, non vérifiée) », « 18 % (aucune règle TVA : hypothèse de travail) » ;
- le contrôle `tva-somme` porte ce libellé dans son détail : un écart de TVA dit
  avec quel taux il a été calculé ;
- le cabinet calcule le taux **par dossier**, sur son exercice et ses bornes.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/tauxDossier.ts` | `TAUX_TVA_HYPOTHESE`, `tauxTvaDuDossier`, `phraseTaux` |
| `src/lib/fiscalCoherence.ts` | `tvaRateLibelle?` dans les deux entrées, repris par `tva-somme` |
| `src/pages/Financials.tsx` | un taux par dossier (régime, exercice, bornes) |
| `src/pages/Tax.tsx` | le libellé du taux dans le contrôle du dossier |
| `src/lib/__tests__/tauxDossier.test.ts` | 11 tests |

## Mesures attendues

| Cas | Attendu |
|---|---|
| 18 % au 2026-01-01, 20 % au 2027-01-01 | exercice 2026 → 18 % · exercice 2027 → 20 % |
| règle d'un régime exonéré à 0 % | le dossier de ce régime → 0 %, l'autre → 18 % |
| règle postérieure à l'exercice | ignorée |
| registre vide | 18 %, « hypothèse de travail », `indicatif` |
| `tva-somme` | le détail nomme le taux et sa provenance |
| cabinet | plus de `find(...)?.rate ?? 18` |
