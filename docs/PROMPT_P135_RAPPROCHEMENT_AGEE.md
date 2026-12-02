# P135 — La balance âgée tombe juste, ou elle dit pourquoi

> Suite de P133 : la balance âgée ne compte plus les encours réglés, donc son
> total **devrait** tomber sur le solde des comptes collectifs. L'écran affichait
> ce total sans jamais dire s'il était réconcilié.

## Le défaut, mesuré

Après P133, deux totaux décrivent le même encours :

- la **balance âgée** (par tiers, compensée) ;
- le **solde des comptes 411 / 401** (au grand livre).

Rien ne les confrontait. Un écart — et il y en a un dès qu'une ligne collective
n'a pas de tiers — passait inaperçu : l'écran montrait un total, l'utilisateur le
croyait complet. Or ces lignes existent : elles sont au grand livre, elles ne sont
dans aucun encours, et **aucun âge ne peut les décrire**.

## La règle

> **Un total qui peut ne pas tomber juste doit dire s'il tombe juste.**

Trois issues, trois phrases :

| Situation | Ce que l'écran dit |
|---|---|
| `écart = 0` | « Balance âgée réconciliée — son total tombe exactement sur le solde des comptes clients et fournisseurs. » |
| écart **avec** lignes orphelines | « Écart de X FCFA — N ligne(s) de compte collectif ne portent aucun tiers […] l'écran « Tiers manquants » les liste et permet de les rattacher. » |
| écart **sans** ligne orpheline | « Écart de X FCFA — aucune ligne collective sans tiers : l'écart vient donc des règles d'encours (écritures non validées, lettrage ou conditions de règlement). » |

Le troisième cas existe pour une raison : **un verdict qui invente une cause est
pire qu'un verdict muet**.

## Livré

- `src/lib/rapprochementAgee.ts` (nouveau, pur) — `lignesCollectivesSansTiers`
  (lignes validées, à montant non nul, sur compte collectif, sans tiers),
  `rapprocherBalanceAgee` ; `estCompteCollectif` et `VerdictRapprochement`
  **internes**.
- `src/pages/Financials.tsx` — solde des comptes `40*`/`41*` calculé sur la
  balance, verdict rendu sous le tableau de la balance âgée (vert / ambre).
- `src/lib/__tests__/rapprochementAgee.test.ts` — 12 tests.

## Mesures

- `estCompteCollectif` (vérifié par le comptage) : `4011`, `411` collectifs ;
  `512`, `601` non ; préfixes paramétrables (`462` avec `["46"]`).
- Lignes orphelines : 2 sur un jeu de 3 ; brouillons et montants nuls ignorés.
- `rapprocherBalanceAgee(1 500 000, 1 500 000, 0)` → `ok`, « Balance âgée
  réconciliée ».
- `(1 200 000, 1 500 000, 3)` → écart `300 000`, description nommant « 3 ligne(s) »
  **et** l'écran « Tiers manquants ».
- `(1 200 000, 1 500 000, 0)` → « Aucune ligne collective sans tiers… ».
- Titre : `Écart de 1 500 000 FCFA` (espace fine insécable assumée, typographie
  française d'`Intl`).
- Bout en bout : dossier dont tout l'encours porte un tiers → **réconcilié** ;
  une ligne orpheline de 250 000 → **écart 250 000**, expliqué.
- Garde vérifiée **en échec** : comptage sans le filtre « sans tiers », verdict
  forcé à « ok » et appel contourné à l'écran → **6 tests** tombent ; restauré →
  12/12.

## Cycle

`tsc` 0 · `vitest` **1395/1395** (130 fichiers, 12 nouveaux) · build 10,21 s /
2 583,31 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne**
(922 exports, 104 de test seul) · `audit:aria` **0** (239 contrôles, 295 boutons).

## Reste

- Le verdict est **global au dossier** : pas de réconciliation par tiers.
- L'écart ne se détaille pas ligne à ligne (il renvoie à « Tiers manquants »).
- Le solde des comptes collectifs inclut les écritures validées seulement, comme
  la balance âgée — un brouillon n'apparaît ni d'un côté ni de l'autre.
