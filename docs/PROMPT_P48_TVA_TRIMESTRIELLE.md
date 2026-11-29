# P48 — La TVA trimestrielle, décidée par le dossier

> Prompt exécuté tel quel. Ce document est le prompt **et** le compte rendu.

## Le constat

La P47 a borné la déclaration TVA à sa période, mais la **périodicité** restait
une convention implicite : `generateTvaDeclaration` ne connaissait que des mois,
`Company` ne portait aucun champ de périodicité, et `resolveTvaPeriode` n'existait
pas. Un contribuable relevant du trimestre devait donc :

- soit déposer douze déclarations mensuelles qui n'ont pas lieu d'être,
- soit fabriquer sa déclaration trimestrielle à la main, hors du produit.

## La décision

**La périodicité est une donnée du dossier, pas une convention de code.**

1. `Company.tvaPeriodicity?: "mensuelle" | "trimestrielle"` (absent = mensuelle,
   donc aucun dossier existant ne change de comportement).
2. `setCompanyTvaPeriodicite(companyId, periodicite)` : refuse une valeur
   inconnue, ne fait rien si la valeur est déjà la bonne, **trace** le changement
   (`COMPANY_TVA_PERIODICITE`, avant → après) — changer la périodicité change le
   découpage de toutes les déclarations à venir.
3. `resolveTvaPeriode(periodicite, periode)` rend **une** résolution que tout le
   monde utilise : libellé (`novembre 2026` ou `T1 2026`), libellé de la période
   **précédente** (T4 de l'année d'avant pour T1), échéance légale
   (`computeMonthlyDueDate` / `computeQuarterlyDueDate`), mois couverts, trimestre.
4. `entriesForQuarter(entries, year, quarter)` dans `periods.ts` : trois mois
   consécutifs, aucune écriture dans deux trimestres.
5. Le crédit se relit **par libellé** (`tvaCreditDePeriode`) : « juin 2026 » et
   « T1 2026 » suivent la même règle (champ structuré P39, à défaut la ligne du
   breakdown).
6. L'écran Fiscalité porte le **choix de périodicité** et le sélecteur de période
   correspondant (mois ou trimestre) ; carte, grille, ventilation et boutons de
   génération suivent.

## Les mesures

`tvaTrimestre.test.ts` (12 tests) :

| Cas | Résultat |
|---|---|
| `quarterOf` sur les douze mois | 1·1·1 / 2·2·2 / 3·3·3 / 4·4·4 |
| filtre du trimestre | 31/01 retenu en T1, 01/04 exclu, 31/12/2026 en T4, 10/02/2025 hors 2026 |
| mensuel, novembre 2026 | libellé « novembre 2026 », période précédente « octobre 2026 », échéance **2026-12-15** |
| T1 2026 | « T1 2026 », précédente **« T4 2025 »**, échéance **2026-04-15** |
| T4 2026 | précédente « T3 2026 », échéance **2027-01-15** |
| trimestre déduit d'un mois | juillet → **T3**, novembre → **T4**, jamais hors année |
| setter | 200 → `trimestrielle`, audit « mensuelle → trimestrielle » ; `annuelle` **refusé**, valeur inchangée |
| quatre trimestres | T1 **152 225**, T2 **707 857**, T3 **597 733**, T4 **1 015 517** → somme **2 473 332** |
| T1 | base **5 230 000** (janvier + février + mars), échéance 15/04 |
| crédit de trimestre | T1 créditeur (achat exceptionnel en mars) → T2 impute **exactement** ce crédit, reporte le reste |
| trimestre vide (T2 2031) | déclaration nulle + ligne « Aucune écriture comptabilisée » |
| dossier mensuel | reste mensuel même si on demande un trimestre ; échéance reportée au **16/02/2026** (le 15 est un dimanche) |
| liquidation IS | inchangée (201 900 dû, 318 100 de crédit) |

## Les vérifications

| Contrôle | Résultat |
|---|---|
| `tsc --noEmit` | 0 erreur |
| `vitest run` | **549/549** (50 fichiers, +12) |
| `npm run build` | 8,86 s |
| `check:conflicts` | 0 marqueur |
| Dossier de démonstration | TVA annuelle **2 473 332**, décomposable en 12 mois **ou** en 4 trimestres |

## Ce qui reste

- La périodicité n'est pas reprise par les **obligations** (le calendrier garde
  les échéances de la règle, pas celles du dossier).
- Pas de bascule automatique `mensuel → trimestriel` selon le CA (seuil légal à
  confirmer par un professionnel).
- La déclaration trimestrielle ne détaille pas les trois mois dans son breakdown.
