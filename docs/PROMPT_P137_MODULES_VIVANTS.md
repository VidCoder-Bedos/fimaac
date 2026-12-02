# P137 — Un module qui ne dort plus est un module qui compte

> Ferme le point 21 de `RESTE_A_FAIRE.md` (« modules morts ») sur son dernier
> angle : l'audit compte les **exports**, personne ne comptait les **fichiers**.

## Le défaut, mesuré

`npm run audit:dead` répond à la question « un export est-il référencé ? ». Il ne
répond pas à « ce fichier est-il encore importé par quelqu'un ? ». Un module
entier peut donc cesser d'être branché **sans qu'aucun test ne s'en aperçoive** :
c'est arrivé quatre fois (`declarationEngine`, `financialStatements`,
`liasseFiller`, `formulaRegistry`, archivés en P40) — découvert par hasard, à la
lecture, jamais par la mesure.

Mesure du dépôt au moment de ce lot :

| Zone | Modules (`.ts`/`.tsx`, hors tests et hors `archive/`) | Non importés par un fichier applicatif |
|---|---|---|
| `src/lib` | 128 | **1** — `src/lib/engine/index.ts` |
| `src/components` | 17 | **0** |

La dette est donc **quasi nulle** ; ce qui manquait n'est pas une correction, mais
une **garde** : la dette restera nulle parce que quelque chose la mesure.

## La règle

> **Un module qui ne dort plus est un module qui compte.** Tout fichier de
> `src/lib` et `src/components` est importé par un fichier applicatif — sauf une
> **liste d'oracles justifiés un par un**, courte, et vérifiée : un oracle n'est
> légitime que si un **test l'importe réellement**.

`src/lib/engine/index.ts` est le seul oracle : moteur factorisé conservé comme
**contre-vérification** des calculs des autres modules (P98). Il ne sert pas
l'application ; il sert à la contester.

## Livré

`src/lib/__tests__/modulesVivants.test.ts` (5 tests, sur le dépôt réel) :

1. **aucun module ne dort** — `lib/` et `components/` croisés avec le graphe
   d'imports relatifs ; tout orphelin hors `ORACLES` fait échouer le test en le
   nommant, avec la marche à suivre (brancher, archiver, ou justifier) ;
2. **la liste est courte et honnête** — `ORACLES` ≤ 2 entrées, et chaque entrée
   correspond à un fichier qui existe ;
3. **un oracle n'est pas un mensonge** — pour chaque entrée, on résout les
   imports de **tous** les tests (`x`, `x.ts`, `x.tsx`, `x/index.ts`,
   `x/index.tsx`) et on exige au moins un importateur ; sinon l'entrée est une
   excuse pour garder du code mort ;
4. **contrôle négatif** — `modules.length > 100` et `tous.length > 150`
   (172 fichiers applicatifs mesurés), pour qu'un script qui viderait le dépôt ne
   passe pas la garde en la rendant vacuité ;
5. **le graphe est réel** — les 23 écrans importent plus de 40 modules distincts :
   la mesure lit bien des imports, pas des chaînes vides.

## Mesures et gardes exécutées en échec

| Garde mise en échec | Résultat |
|---|---|
| ajout de `src/lib/moduleDormant.ts` (jamais importé) | **1 rouge** : « aucun module de lib/ ou components/ ne dort hors liste » |
| oracle remplacé par un fichier que **aucun test** n'importe (`src/lib/prisma.ts`) | **3 rouges**, dont « déclaré oracle mais aucun test ne l'importe : expected 0 to be greater than 0 » |
| restauration | **5/5** |

Deux seuils arbitraires de la première rédaction ont été **corrigés par la
mesure** (`tous.length > 250` → 172 réels ; `libsVus.size > 40` tenait) : un
seuil inventé rend une garde rouge pour de mauvaises raisons.

## Vérifications

`tsc --noEmit` 0 erreur · `vitest` **1414/1414** (132 fichiers) · build 10,15 s /
2 585,16 kB (gzip 734,46) · `check:conflicts` propre · `audit:dead` **924
exports, 0 mort, 0 interne, 103 de test seul** · `audit:aria` **0** (240
contrôles, 295 boutons).

## Reste

- la garde ne lit que les imports **relatifs** : un module branché par un alias
  (`@/lib/…`) compterait à tort comme dormant — il faudra élargir la regex le
  jour où un alias apparaîtra ;
- `src/pages` et `src/hooks` ne sont pas couverts (un écran non routé reste
  invisible) : la mesure s'arrête à `lib`/`components`, où vivait la dette ;
- la garde décrit l'**état** du graphe, pas la **qualité** du branchement : un
  module importé mais jamais appelé reste possible.
