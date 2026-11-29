# P58 — Un exercice qui n'est pas l'année civile

> Prompt exécuté tel quel. Dernière limite structurelle identifiée aux P55/P56 :
> l'exercice était partout identifié par un **préfixe d'année**.

## 1. Le problème

L'exercice est une donnée (`FiscalYear.startDate` → `endDate`), mais tout le
calcul le réduisait à `AAAA` :

| Endroit | Filtre appliqué | Effet sur un exercice 2025-07-01 → 2026-06-30 |
|---|---|---|
| `entriesForExercise` (P55) | `date.slice(0,4) === "2025"` | perd janvier → juin 2026, garde janvier → juin 2025 (hors exercice) |
| `runFiscalChecks` (TVA) | `yearOfTvaLabel(label) === 2025` | voit 6 déclarations sur 12 |
| déclaration IS | écritures de l'année civile | chiffre d'affaires faux |

Mesure sur le dossier de démonstration ramené à un exercice décalé, avec quatre
ventes (mars 2025 : 9 000 000 hors exercice · août 2025 : 2 000 000 · mars 2026 :
3 000 000 · septembre 2026 : 7 000 000 hors exercice) :

| Calcul | Avant (préfixe d'année) | Après (bornes) |
|---|---|---|
| TVA déclarée vue par le contrôle | **360 000** (août 2025 seule) | **900 000** (août 2025 + mars 2026) |
| TVA recalculée sur « l'exercice » | **1 980 000** (inclut mars 2025, exclut mars 2026) | **900 000** |
| Écart affiché | **−1 620 000**, inventé | **0**, conforme |
| Produits de la déclaration IS | 11 000 000 | **5 000 000** |

## 2. La décision

1. **La clef d'exercice reste l'année de début** (`anneeExercice`), convention
   déjà utilisée par `exerciceOuvert` (P56) et les libellés de déclaration
   (`Exercice 2025`) : rien ne change pour un exercice calendaire.
2. **Les écritures sont bornées par les dates** de l'exercice
   (`entriesDeExercice`, bornes incluses). L'année n'est qu'un repli quand le
   dossier n'a pas d'exercice déclaré.
3. **Les mois de TVA se lisent sur les bornes** : `exerciseMonths` énumère les
   douze mois de l'exercice (juillet 2025 → juin 2026), et la couverture se
   compte en clefs `AAAA-MM`. Un mois manquant est nommé avec son année
   (« mars 2026 ») dès que l'exercice enjambe deux années civiles.
4. **Le libellé suit** : `libelleExercice` rend « Exercice 2025-2026 » pour un
   exercice décalé, « Exercice 2026 » sinon. Il est affiché dans le sélecteur
   d'exercice et le titre des contrôles fiscaux.
5. L'audit de la déclaration IS nomme les bornes : « … (2025-07-01 → 2026-06-30) ».

## 3. Ce qui est livré

| Fichier | Contenu |
|---|---|
| `src/lib/periods.ts` | `anneeExercice`, `libelleExercice`, `exerciceDe`, `exerciceDeDate`, `entriesDeExercice` |
| `src/lib/fiscalCoherence.ts` | `exerciseMonths`, `bornes` dans `FiscalCoherenceInput` / `DossierFiscalInput`, couverture TVA en clefs `AAAA-MM`, mois nommés avec l'année quand l'exercice est décalé |
| `src/lib/actions.ts` | déclaration IS bornée par l'exercice déclaré, audit avec les bornes |
| `src/pages/Tax.tsx` | écritures, contrôles et libellés bornés ; sélecteur avec le libellé réel |
| `src/pages/Financials.tsx` | vue cabinet : bornes par dossier |
| `src/lib/__tests__/exerciceDecale.test.ts` | **8 tests** |

## 4. Mesures attendues (vérifiées par les tests)

| Mesure | Valeur |
|---|---|
| `anneeExercice` / `libelleExercice` | **2025** / **« Exercice 2025-2026 »** (calendaire : « Exercice 2026 ») |
| Écritures retenues dans les bornes | **2025-08-10** et **2026-03-15** (ni mars 2025, ni septembre 2026) ; bornes incluses (01/07 et 30/06 retenues) |
| `exerciseMonths` | **12** mois, de **2025-07** à **2026-06** ; calendaire : 2026-01 → 2026-12 |
| Déclaration IS | produits **5 000 000**, résultat fiscal **5 000 000**, IS dû **1 350 000** ; audit « (2025-07-01 → 2026-06-30) » |
| Contrôle TVA avec bornes | déclaré **900 000** = recalculé **900 000**, statut **ok**, couverture **ok** |
| Contrôle TVA sans bornes | déclaré **360 000** vs recalculé **1 980 000**, écart **−1 620 000**, statut **critique** |
| Mois manquant | nommé **« mars 2026 »**, août jamais cité |
| Doublon à cheval sur deux années | `T2 2026` + `mai 2026` → **critique**, « mai 2026 » nommé |

## 5. Vérifications exigées avant PR

`npx tsc --noEmit` 0 · `npx vitest run` **632/632 (60 fichiers)** ·
`npm run build` · `npm run check:conflicts` propre · dossier de démonstration
inchangé (exercice calendaire : IS dû 201 900, TVA **2 473 332**, actif = passif
27 960 921) — la réécriture de la couverture TVA ne change aucun chiffre
calendaire (les 624 tests antérieurs passent sans retouche).

## 6. Hors périmètre (assumé)

- Les **échéances** (`computeMonthlyDueDate`, trimestres) restent calculées sur
  le mois civil : elles ne dépendent pas des bornes de l'exercice.
- La liasse imprimée garde son millésime d'exercice ; les colonnes N / N-1
  restent deux balances importées, pas deux exercices datés.
- Un exercice **clos** peut encore être contrôlé (lecture seule) : aucune
  restriction nouvelle n'est ajoutée ici.
