# P164 — La chaîne de vérification tourne sur chaque PR

> Reste écrit dans `RESTE_A_FAIRE.md` §4 : « aucune CI ne lance `verify` sur une
> PR ». La P155 avait rendu les audits **capables d'échouer** ; ils n'étaient
> simplement lancés par personne d'autre que celui qui y pensait.

## Le défaut, mesuré

`npm run verify` enchaîne **sept** étapes : `check:conflicts`, `tsc --noEmit`,
`audit:dead`, `audit:aria`, `audit:tables`, `vitest run`, `vite build`.

| Ce que le dépôt avait | Conséquence |
|---|---|
| `npm run verify` dans `package.json` | un humain devait y penser |
| trois audits qui **échouent** sur ce qu'ils dénoncent (P155) | personne ne les exécutait à la réception d'une PR |
| `scripts/install-hooks.sh` (hook de conflits) | local seulement : `git commit --no-verify` passe |
| aucun dossier `.github/` | **aucune** PR ne pouvait être « verte sans vérification » : elle l'était toujours |

## La règle

> **Une PR ne se dit pas verte : elle a été vérifiée.**

- `.github/workflows/verify.yml` : `npm ci` puis `npm run verify` sur
  **chaque** pull request et sur `main` après fusion ;
- installation par `npm ci` (verrou), jamais `npm install` : la CI teste
  l'arborescence figée, pas une autre ;
- même majeure de Node que le poste (**22**) : sinon on vérifie un autre runtime
  que celui sur lequel on travaille ;
- une exécution par référence (`concurrency`) : une PR poussée deux fois ne
  laisse pas deux vérifications concurrentes ;
- une **garde de dérive** dans la suite de tests : si une étape disparaît de
  `verify`, ou si le workflow cesse de lancer `verify`, ou si la version de Node
  diverge, **le test échoue** — la CI ne peut pas s'arrêter de vérifier en
  silence.

## Livré

| Fichier | Rôle |
|---|---|
| `.github/workflows/verify.yml` (nouveau) | `npm ci` + `npm run verify` sur `pull_request` et `push: main` |
| `src/lib/__tests__/chaineDeVerification.test.ts` (nouveau) | 4 tests : contenu de `verify`, existence des trois audits, workflow branché, version de Node alignée |

## Mesures

- `verify` contient bien **7** étapes ; les trois audits sont des scripts réels ;
- le workflow déclenche sur `pull_request`, installe par `npm ci`, lance
  `npm run verify`, et ne contient **pas** `npm install` ;
- `node -v` au poste : **v22.22.3** ; workflow : `node-version: 22` — même majeure.

## Gardes exécutées en échec

| Injection | Rouges |
|---|---|
| `audit:tables` retiré de `verify` | **1** |
| `node-version: 20` dans le workflow | **1** |
| workflow supprimé | **2** |
| restauration | **4/4** |

## Vérifications

`tsc --noEmit` 0 erreur · `vitest` **1685/1685** (154 fichiers) · `npm run verify`
vert (conflits, `tsc`, trois audits, tests, build 12,81 s / 2 625,31 kB, gzip
745,47) · `audit:dead` **972 exports, 828 vivants, 105 de test seul, 0 inutile,
0 mort** · `audit:aria` **0** · `audit:tables` **0**.

## Reste

- la CI ne **bloque** pas la fusion : la branche `main` n'exige pas le statut
  `verify` (cela se règle dans les réglages du dépôt, pas dans un fichier) ;
- pas de cache du dossier `dist` ni de rapport de couverture : `verify` ne mesure
  pas la couverture des tests ;
- la CI ne teste qu'un système (Ubuntu) et une version de Node : ni Windows, ni
  Node 20/24 ;
- `scripts/install-hooks.sh` reste local : un commit direct sur `main` sans PR ne
  passe par aucun des deux contrôles.
