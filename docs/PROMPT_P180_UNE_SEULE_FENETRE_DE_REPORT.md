# P180 — Une seule fenêtre de report, lue dans la règle

> Reste nommé par la P178 : « le contrôle `deficit-expire` de la P63 lit encore
> le défaut dans son propre écran, pas la règle ».

## Le défaut, mesuré

La P178 a appris à la **déclaration d'IS** à lire `reportDeficitAnnees` dans la
règle. Quatre autres lecteurs de la même fenêtre sont restés sur la constante :

| Lecteur | Fenêtre utilisée |
|---|---|
| `generateIsDeclaration` (`actions.ts`) | **la règle** (P178) |
| contrôle `deficit-chaine` (`fiscalCoherence.ts`) | 5 ans, en dur |
| contrôle `deficit-expire` (`fiscalCoherence.ts`) | 5 ans, en dur |
| `liquidationOptionsDossier` (liasse, atelier d'états) | 5 ans, en dur |

Mesure, règle IS datée au 2026-01-01 avec `reportDeficitAnnees: 1`, déficit né en
2023, exercice 2026 :

```
runFiscalChecks({ …, taxRules: [regle 1 an] })  →  « aucun contrôle deficit-expire »
```

Le déficit est **déjà perdu** pour la déclaration, et le contrôle qui existe
précisément pour dire une perte n'en dit rien. Une règle posée en P178 ne
changeait donc qu'un écran sur quatre.

## La règle

> **La fenêtre de report se lit une fois, dans la règle en vigueur — et tous les
> lecteurs lisent celle-là.**

- `fenetreReportDepuisRegles(rules, exercise)` : parmi les règles `IS` en vigueur
  au 31/12 de l'exercice, la plus récemment datée ; si elle porte
  `reportDeficitAnnees`, cette valeur — sinon le défaut, **nommé comme tel** ;
- `phraseFenetre` écrit la provenance : « report limité à 1 an (règle IS du
  2026-01-01) » ou « report limité à 5 ans (valeur par défaut, à confirmer) » ;
- la déclaration, les deux contrôles et la liquidation de la liasse passent tous
  par cette fonction ;
- sans règle (registre vide, exercice sans règle datée), le comportement d'avant
  est conservé — mais la phrase dit « valeur par défaut ».

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/fenetreDeficit.ts` | `fenetreReportDepuisRegles`, `optionsFenetre`, `phraseFenetre` |
| `src/lib/actions.ts` | la déclaration d'IS lit la fenêtre par la fonction |
| `src/lib/fiscalCoherence.ts` | `taxRules?` dans les deux entrées ; deux contrôles sur la même fenêtre |
| `src/lib/liasseLiquidation.ts` | `taxRules?` dans le contexte de liquidation |
| `src/pages/Tax.tsx`, `src/pages/Liasse.tsx` | passent `db.taxRules` |
| `src/lib/__tests__/fenetreDeficit.test.ts` | 11 tests |

## Mesures attendues

| Cas | Attendu |
|---|---|
| règle à 1 an, déficit 2023, exercice 2026 | contrôle `deficit-expire` présent, 1 000 000, « règle IS du 2026-01-01 » |
| sans règle | même contrôle, « valeur par défaut, à confirmer », 5 ans |
| règle à 7 ans | le déficit 2023 est encore reportable : aucun contrôle |
| liasse | `deficitsReportables` identique à la déclaration |
| deux règles IS datées | la plus récente en vigueur gagne |
| règle datée après l'exercice | ignorée (elle ne vaut pas encore) |
