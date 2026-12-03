# P148 — Un tableau de chiffres se nomme

> Reste de la promesse 13 : « les tableaux de la liasse gardent la navigation
> native ». Avant d'ajouter des flèches, mesure faite — et la mesure a changé le
> lot.

## Le défaut, mesuré

Balayage de l'arbre syntaxique (`scripts/audit-tables.mjs`), sur les 13 fichiers
qui contiennent des tables :

| Constat | Conséquence pour un lecteur d'écran |
|---|---|
| **52 des 56 `<table>` sans `aria-label` ni `aria-labelledby`** | il annonce « tableau », sans dire *quel* tableau |
| **229 des 230 `<th>` sans `scope`** | il lit les cellules sans jamais dire si l'en-tête coiffe une colonne ou une ligne |
| `<thead>` absent de `Liasse.tsx`, `AccountInquiry.tsx`, `WorkbookExtractor.tsx`, `ConformityWorkshop.tsx` | les en-têtes ne sont pas rattachés structurellement au corps |

## La règle — l'inverse de la P144, et pour une raison nommée

> **Un tableau qui n'a aucune action par ligne ne se « parcourt » pas : il se
> nomme.**

La P144 a donné au grand livre une ligne tabulable, des flèches et Entrée — parce
qu'une ligne de grand livre **ouvre son écriture**. Une ligne de bilan, de TAFIRE
ou de note annexe n'ouvre rien : lui donner `tabIndex` et des flèches aurait
doublé le nombre d'arrêts de tabulation pour zéro action, et un Entrée qui ne
fait rien est un mensonge.

Ce qu'on lui donne donc : un **nom** (ce que la feuille contient) et des
**portées** (chaque en-tête dit ce qu'il coiffe).

## Livré

| Fichier | Rôle |
|---|---|
| `scripts/audit-tables.mjs` | balayage AST : tableaux, noms, en-têtes, portées ; `--json` ; sort en erreur s'il reste une anomalie |
| `package.json` | `npm run audit:tables` |
| 13 fichiers de `src` | **56 noms de tableaux** choisis (liasse, états imprimés, journal, import, lettrage, clôture, tiers manquants, balance âgée, échéanciers, obligations, immobilisations, paie, contrôles fiscaux, country packs, extracteur de classeur…) et **230 `scope="col"`** |
| `src/lib/__tests__/tablesNommees.test.ts` | 6 tests, dont un **contrôle négatif** (le balayage doit encore voir ≥ 50 tableaux et ≥ 200 en-têtes) |

## Mesures

- avant : `56` tableaux, `4` nommés, `230` en-têtes, `1` avec portée → **52 + 229 anomalies** ;
- après : `56 / 56` nommés, `230 / 230` avec portée → **0 anomalie** ;
- noms de la liasse vérifiés un par un : « Bilan — actif », « Bilan — passif »,
  « Compte de résultat », « Tableau des flux de trésorerie (TAFIRE) », « Notes
  annexes — valeurs N, N-1 et variation », « Contrôles de cohérence de la
  liasse », « Notes annexes calculées depuis la balance », « Balance 6 colonnes —
  N et N-1 ».

## Défauts trouvés en écrivant le lot

- **trois gardes de source des lots précédents** comparaient l'ancienne balise
  exacte (`<th className="…">Date</th>`, l'en-tête des tranches d'âge, l'en-tête
  « Solde ») : **réécrites** vers la balise avec `scope`, pas supprimées ;
- `<thead>` manquant dans quatre fichiers : non corrigé ici (la portée suffit à
  la lecture), noté dans le reste.

## Gardes exécutées en échec

| Injection | Résultat |
|---|---|
| `aria-label` retiré d'un tableau de la liasse + un `scope="col"` retiré dans `Tax.tsx` | script **exit 1 / 2 anomalies** · test **4 rouges** |
| restauration | **0 anomalie**, 6/6 |

## Vérifications

`tsc --noEmit` 0 erreur · `vitest` **1561/1561** (143 fichiers) · build 11,94 s /
2 609,29 kB (gzip 740,67) · `check:conflicts` propre · `audit:dead` **959 exports,
815 vivants, 105 de test seul, 0 interne, 0 mort** · `audit:aria` **0** (249
contrôles, 303 boutons) · `audit:tables` **56/56, 230/230, 0 anomalie**.

## Reste

- quatre écrans n'ont pas de `<thead>` (la portée compense, la structure non) ;
- le PDF imprimé (`LiassePrint`, `StatementsPrint`) nomme ses tables mais reste un
  rendu papier : ses noms ne servent qu'à l'aperçu HTML ;
- la liasse n'offre toujours pas de **sélection** (ce n'est pas un tableau
  d'actions — décision de ce lot) ;
- `audit:tables` n'est pas encore branché dans `npm run verify` ni dans la CI.
