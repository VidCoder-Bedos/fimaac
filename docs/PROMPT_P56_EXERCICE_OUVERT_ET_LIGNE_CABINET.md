# P56 — L'exercice du dossier, et une ligne cabinet qui ouvre le dossier

> Prompt exécuté tel quel. Deux manques liés : la vue cabinet contrôlait tous
> les dossiers sur **la même année civile**, et ses lignes ne menaient nulle part.

## 1. Le problème

| Constat | Conséquence |
|---|---|
| `Financials.tsx` : `const exerciceControle = String(new Date().getFullYear())` | un dossier dont l'exercice ouvert est 2025 (2026 pas encore ouvert) est contrôlé sur un exercice **vide** — et rien ne le dit |
| `Tax.tsx` : `useState(String(new Date().getFullYear()))` | même défaut à l'écran du dossier : l'exercice par défaut n'est pas celui du dossier |
| Liste d'exercices figée à `année − 1 / année / année + 1` | l'exercice 2023 d'un dossier n'est pas sélectionnable |
| La ligne cabinet est du texte | pour agir sur un écart, il faut retrouver le dossier à la main, puis son onglet |

Sur la démonstration, choisir « Exercice 2025 » dans la vue cabinet ne montrait
rien de 2025 — et ne montrait pas non plus qu'on regardait le mauvais exercice.

## 2. La décision

1. **`exerciceOuvert(fiscalYears, companyId, today)`** (`periods.ts`) : l'exercice
   **ouvert** qui contient la date du jour, sinon le plus récent des exercices
   ouverts, sinon l'année civile du jour. Un exercice clos n'est jamais choisi,
   et l'exercice d'un autre dossier jamais emprunté.
2. La vue cabinet calcule **un exercice par dossier** (`exerciceOuvert`) et
   l'affiche dans une colonne « Exercice ». Le sous-titre ne promet plus une
   année commune.
3. L'écran Fiscalité démarre sur `exerciceOuvert`, et son sélecteur liste **les
   exercices réels du dossier** (plus la liste figée à trois années).
4. La ligne cabinet **ouvre le dossier** : le nom devient un lien qui pose le
   scope sur l'entreprise et mène à `/app/fiscalite?onglet=controles`. L'onglet
   « Contrôles fiscaux » lit son onglet initial dans l'URL (`?onglet=controles`)
   puis reste pilotable à la main.

## 3. Ce qui est livré

| Fichier | Contenu |
|---|---|
| `src/lib/periods.ts` | `exerciceOuvert(fiscalYears, companyId, today?)` |
| `src/pages/Financials.tsx` | exercice par dossier, colonne « Exercice », nom cliquable (`setScope` + `navigate`) |
| `src/pages/Tax.tsx` | exercice par défaut = exercice ouvert ; liste d'exercices issue des `fiscalYears` ; onglet initial depuis `?onglet=` |
| `src/lib/__tests__/exerciceOuvert.test.ts` | **8 tests** |

## 4. Mesures attendues (vérifiées par les tests)

| Mesure | Valeur |
|---|---|
| Exercice contenant le jour (2025, 2026, 2027 ouverts) | **2026** |
| Aucun exercice ne contient le jour | le plus récent ouvert : **2025** |
| Exercice 2026 **clos**, 2025 ouvert | **2025** (un exercice clos n'est jamais choisi) |
| Exercices d'un autre dossier uniquement | **ignorés** |
| Dossier sans exercice | année civile du jour |
| Dossier de démonstration | **exercice courant** |
| Contrôle sur l'exercice courant | `tva-somme` **critique**, constaté **90 000** |
| Même contrôle sur l'exercice précédent | absence → `info`, **0 critique** |
| Vue cabinet, deux dossiers | chacun jugé sur ses données : le dossier ouvert garde ses contrôles, le dossier sans écriture **0 critique** |

## 5. Vérifications exigées avant PR

`npx tsc --noEmit` 0 · `npx vitest run` **619/619 (58 fichiers)** ·
`npm run build` · `npm run check:conflicts` propre · dossier de démonstration
inchangé (IS dû 201 900, TVA 2 473 332, actif = passif = 27 960 921).

## 6. Hors périmètre (assumé)

- L'exercice reste identifié par son **année de rattachement** : un exercice
  décalé (juillet → juin) n'est toujours pas modélisé (voir P55, même limite).
- La ligne cabinet ouvre l'onglet des contrôles, pas un dossier « client »
  complet ; l'onglet reste choisi à la main ensuite.
- Pas de mémorisation de l'exercice choisi dans l'URL côté dossier (le scope
  cabinet, lui, est déjà persisté).
