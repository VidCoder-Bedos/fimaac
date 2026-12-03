# P156 — La garde des modules ne voyait que la moitié du dépôt

> Reste du point 21 de l'inventaire : « la garde P137 ne lit que les imports
> relatifs et ignore `src/pages` / `src/hooks` ». Mesure avant d'écrire, sur la
> garde elle-même.

## Le défaut, mesuré

| Constat (garde P137) | Mesure |
|---|---|
| périmètre : `src/lib` + `src/components` seulement | **150** fichiers vus sur **183** fichiers applicatifs ; `src/pages` (**23** fichiers) et `src/utils` hors regard |
| imports : `from "\.[^"]+"` uniquement | un module chargé par `import("./x")` (le dépôt en a un : `xlsxGrid` → `xlsx-sanitizer`) ou par effet de bord `import "./x"` est **invisible** |
| comparaison par **nom de fichier** | le dépôt compte **3** fichiers `types.ts` et **2** `fiscalite.ts` : un `types.ts` mort restait couvert par un `types.ts` vivant |

Preuve de l'aveuglement, exécutée : deux modules orphelins déposés dans le dépôt
(`src/pages/Morte.tsx`, `src/utils/orphelin.ts`) → **ancienne garde 5/5 verte**.

## La règle

> **Une garde de modules compte des chemins, lit les trois formes d'import et
> regarde tout `src` — pas la moitié qui l'arrange.**

- parcours de `src` entier (tests, `archive` et `.d.ts` exclus) ;
- trois formes lues : `from "…"`, `import "…"` (effet de bord), `import("…")`
  (chargement paresseux) — les `import("./t").Type` en position de **type** ne
  comptent pas comme usage applicatif ;
- chaque spécificateur relatif est **résolu** vers un fichier réel
  (`.ts`, `.tsx`, `index.ts`, `index.tsx`) : deux fichiers de même nom ne se
  confondent plus ;
- deux exceptions nommées : le point d'entrée `src/main.tsx` (appelé par le
  navigateur) et l'oracle `src/lib/engine/index.ts` (moteur de contre-vérification),
  dont un test vérifie qu'il est réellement importé par un test.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/__tests__/modulesVivants.test.ts` | garde réécrite : tout `src`, trois formes d'import, résolution par chemin, 4 tests sur dépôt fabriqué |

## Mesures

- dépôt réel : **183** fichiers applicatifs analysés (contre 150), **0** orphelin
  hors liste ; `pages` = 23, `utils` > 0 ;
- injections `src/pages/Morte.tsx` + `src/utils/orphelin.ts` :
  **ancienne garde 5/5 verte**, **nouvelle garde 1 rouge** nommant
  `src/pages/Morte.tsx` et `src/utils/orphelin.ts` ;
- dépôt fabriqué : un module importé par `import("./paresseux")` **n'est pas**
  orphelin ; un module importé par `import "./styles-effet"` **n'est pas**
  orphelin ; `vraimentMort.ts` l'est ;
- dépôt fabriqué : `lib/types.ts` importé ne couvre pas `engine/types.ts` →
  l'orphelin est bien `["engine/types.ts"]` ;
- dépôt fabriqué : `import { X } from "./boite"` résout `boite/index.ts` ;
- `audit:dead` reste à **0 inutile / 0 mort** : les fixtures composent le mot
  `export`, sinon l'audit texte le compterait comme un export du dépôt.

## Vérifications

`tsc --noEmit` 0 erreur · `vitest` **1636/1636** (149 fichiers) · `npm run verify`
vert (conflits, `tsc`, trois audits, tests, build 12,61 s / 2 614,78 kB, gzip
742,48) · `audit:dead` **964 exports, 820 vivants, 105 de test seul, 0 inutile,
0 mort** · `audit:aria` **0** · `audit:tables` **0**.

## Reste

- la garde ne lit que les imports **relatifs** : le dépôt n'utilise aucun alias
  (`@/…`), mais en introduire un rendrait la résolution aveugle ;
- les imports **de type** comptent comme usage (un module qui ne serait importé
  que pour un type paraîtrait vivant) ;
- `src/index.css`, `src/App.tsx` et les fichiers de données ne sont pas des
  modules : la garde ne juge que `.ts`/`.tsx` ;
- aucune vérification des **dossiers** vides ni des fichiers d'un autre type
  (`.json`, `.svg`) jamais importés.
