# P157 — Un tableau de chiffres dit aussi où sont ses en-têtes

> Reste de la promesse 13 : « `<thead>` absent de 4 écrans ». Mesure avant
> d'écrire, sur les 56 tableaux de l'application.

## Le défaut, mesuré

| Constat | Mesure |
|---|---|
| tableaux sans **aucune ligne d'en-tête** | **12 sur 56** |
| où | bilans, compte de résultat et TAFIRE **imprimés** (`StatementsPrint`, `LiassePrint`), balance générale imprimée, liste des comptes (`Accounting`), TAFIRE de l'écran (`Liasse`), rapprochement bancaire (2 tableaux, `Operations`) |
| `<th>` de l'application | 230, tous avec `scope` — mais dans 12 tableaux, **aucun `<th>`** : il n'y avait rien à portée |

Conséquence : un lecteur d'écran annonce « tableau », puis lit `2 500 000` sans
jamais dire que la colonne est celle des **montants**. Et ces tableaux partent à
l'impression : une colonne de chiffres sans en-tête ne se relit pas non plus sur
le papier.

## La règle

> **Un tableau de chiffres nomme ses colonnes, sinon la colonne ne veut rien dire.**

Les 12 tableaux ont une ligne d'en-tête (`<thead>` + `<th scope="col">`), avec
des libellés qui disent la colonne : `Information / Valeur`, `Poste / Montant`,
`Flux / Montant`, `Date / Libellé / Montant ( / Pointé)`,
`Sélection / Compte / Libellé / Sens normal / Imputable`. Les en-têtes portent
`sr-only` : la liasse imprimée garde sa mise en page, l'information existe pour
qui lit à l'oreille.

`scripts/audit-tables.mjs` refuse désormais un `<table>` sans `<thead>` :
l'anomalie « table sans en-tête » s'ajoute aux deux existantes, et l'audit sort
en échec (P155).

## Livré

| Fichier | Rôle |
|---|---|
| `src/components/StatementsPrint.tsx` | 3 en-têtes (bilan actif, bilan passif, compte de résultat) |
| `src/components/LiassePrint.tsx` | 5 en-têtes (identité, actif, passif, résultat, TAFIRE) |
| `src/pages/Accounting.tsx` | 1 en-tête (liste des comptes d'une classe) |
| `src/pages/Liasse.tsx` | 1 en-tête (TAFIRE de l'écran) |
| `src/pages/Operations.tsx` | 2 en-têtes (relevé, écritures 521) |
| `scripts/audit-tables.mjs` | règle « table sans en-tête » |
| `src/lib/__tests__/tablesNommees.test.ts` | 2 tests : dépôt à 0, cas fabriqué détecté |

## Mesures

- tableaux de l'application : **56**, tous nommés, tous avec `<thead>` ;
- `<th>` : **261** (230 avant), toutes avec `scope` ;
- anomalie fabriquée (`<table aria-label>` + `<tbody>` directement) :
  « table sans en-tête » détectée ;
- injection : en-tête retiré du relevé de `Operations.tsx` → **1 rouge**
  (`Operations.tsx:94 — table sans en-tête`) ; restauré → 8/8 ;
- `audit:tables` sort en échec sur cette même injection (exit 1).

## Vérifications

`tsc --noEmit` 0 erreur · `vitest` **1638/1638** (149 fichiers) · `npm run verify`
vert (conflits, `tsc`, trois audits, tests, build 13,02 s / 2 617,52 kB, gzip
742,74) · `audit:dead` **964 / 820 / 105 / 0 / 0** · `audit:aria` **0** ·
`audit:tables` **56 / 56 / 261 portées / 0 anomalie**.

## Reste

- les en-têtes sont `sr-only` : **visuellement**, un lecteur voyant ne voit
  toujours pas de ligne de titre au-dessus des montants (la mise en page de la
  liasse imprimée n'a pas été revue) ;
- un `<thead>` vide ou un `<th>` qui ne coiffe pas la bonne colonne n'est pas
  détecté : l'audit vérifie la **présence** de l'en-tête et sa portée, pas son
  contenu ;
- les lignes de zone (`colSpan={2}`, TAFIRE) ne sont pas des en-têtes de colonne :
  elles restent dans `<tbody>`, ce qui est correct mais non vérifié ;
- la liasse n'a toujours **pas de sélection** de lignes (le second point de la
  promesse 13).
