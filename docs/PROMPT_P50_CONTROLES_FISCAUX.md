# P50 — Les déclarations contre les moteurs : contrôles fiscaux

> Prompt exécuté tel quel. Ce document est le prompt **et** le compte rendu.

## Le constat

Les contrôles croisés existants (`crossCheck.ts`) comparent la comptabilité à la
paie, à la TVA calculée et aux états financiers. **Aucun** ne relisait les
déclarations *déposées* face aux moteurs. Trois défauts réels restaient donc
invisibles :

- une déclaration TVA déposée **deux fois** sur la même période (bascule de
  périodicité P48, double clic, période régénérée) ;
- un mois **porteur d'écritures** sans déclaration ;
- une déclaration IS qui ne dit pas le même impôt que la **liasse** (P44) ou qui
  n'impute pas le crédit / le déficit de l'exercice précédent (P46).

## La décision

Un module dédié, `src/lib/fiscalCoherence.ts`, qui **ne calcule aucun impôt
nouveau** : il relit les déclarations, les recompose avec les **mêmes** fonctions
que la production (`computeTvaFiscal`, `deficitsReportablesAt`, la liquidation
de la liasse) et nomme chaque écart.

| Contrôle | Attend un | Comparé à |
|---|---|---|
| `tva-somme` | TVA recalculée sur l'exercice | somme des déclarations TVA de l'année |
| `tva-doublon` | aucun mois couvert deux fois | libellés mensuels **et** trimestriels lus (`monthsOfTvaLabel`) |
| `tva-manquant` | chaque mois avec écritures déclaré | couverture réelle |
| `is-chaine-credit` | crédit reporté par N-1 | crédit imputé par N |
| `deficit-chaine` | déficit porté par la déclaration | chaînage recalculé (P46) |
| `is-liasse-impot` / `is-liasse-credit` / `is-liasse-base` | liquidation de la liasse | déclaration IS de l'exercice |

Sur l'écran Fiscalité, un onglet **« Contrôles fiscaux »** affiche les six
contrôles avec attendu, constaté, écart signé, statut et la phrase qui explique
d'où vient chaque montant. La liquidation de la liasse y est recalculée depuis la
balance du dossier, comme sur la page Liasse.

## Les mesures

`fiscalCoherence.test.ts` (13 tests) :

| Cas | Résultat |
|---|---|
| « janvier 2026 » + « T1 2026 » | **critique**, janvier déclaré deux fois, libellés nommés |
| janvier déclaré, février oublié | **avertissement**, « février » nommé |
| somme déclarée 120 000 vs recalcul 90 000 | **critique**, écart **+30 000** |
| TVA de décembre N-1 | non comptée dans l'exercice N |
| crédit N-1 de 318 100 non imputé en N | **critique** (attendu 318 100, constaté 0) |
| déficit stocké 900 000 vs chaînage 479 000 | **avertissement**, écart 421 000 |
| IS déclaré identique à la liasse | trois contrôles **conformes** |
| impôt liasse 250 000 vs déclaré 201 900 | **critique**, écart **−48 100** |
| aucune déclaration | « Aucune déclaration IS/TVA » — aucun rapport inventé |
| synthèse | critique l'emporte ; `ok + warnings + criticals = total` |

## Les vérifications

| Contrôle | Résultat |
|---|---|
| `tsc --noEmit` | 0 erreur |
| `vitest run` | **571/571** (52 fichiers, +13) |
| `npm run build` | 9,07 s |
| `check:conflicts` | 0 marqueur |
| Accessibilité | test de contraste : `text-slate-400` remplacé par `text-slate-500` (AA) |
| Dossier de démonstration | inchangé (TVA 2 473 332, IS dû 201 900) |

## Ce qui reste

- Les contrôles portent sur **un** exercice et un dossier à la fois : pas de vue
  cabinet consolidée.
- Aucun contrôle ne compare la **DAS** ou la **CNSS déclarée** au calcul — c'est
  le rôle de `crossCheck.ts`, qui reste séparé.
- Le seuil de tolérance est d'**un franc** (arrondis) ; aucune tolérance
  paramétrable n'est offerte.
