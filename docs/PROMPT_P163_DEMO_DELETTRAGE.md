# P163 — La démonstration montre aussi un délettrage

> Dernier reste de la promesse (26) : « délettrage non signalé ». La P138 avait
> donné au geste inverse sa trace ; la démonstration, elle, ne montrait que des
> lettrages qui restaient posés.

## Le défaut, mesuré

Le dossier de démonstration, après P152 et P160, portait **deux** traces
`LETTER` (`A` le 28 janvier, `P` le 25 janvier) et **aucune** trace `UNLETTER`.

| Ce que la démonstration montrait | Ce qu'un utilisateur ne pouvait pas voir |
|---|---|
| lettrer une paire, en entier (`A`) et en partie (`P`) | **défaire** un lettrage posé trop vite |
| deux traces datées et nommées | la trace du geste inverse, et son horodatage postérieur |
| quatre lignes lettrées, toutes datées | le cas « lettré puis délettré » de `datesDeLettrageParLigne` |
| rien | qu'après un délettrage les lignes redeviennent **à lettrer** |

## La règle

> **La démonstration montre aussi le geste inverse : lettrer, puis défaire.**

- une paire **équilibrée** est lettrée puis délettrée : loyer de janvier
  (`LOY-202601`, 250 000 au crédit) et son règlement (`VIR-202601`, 250 000 au
  débit), tous deux sur le compte `4011` ;
- **deux** traces sont écrites, `LETTER` le **20 janvier** et `UNLETTER` le
  **27 janvier** (sept jours après), toutes deux nommant les mêmes deux lignes ;
- les lignes se retrouvent **ouvertes**, exactement dans l'état d'avant : le
  délettrage ne déplace aucun chiffre de la démonstration ;
- le FEC n'exporte pour elles **ni code, ni date** — elles ne sont plus lettrées,
  même si le lettrage a eu lieu et reste tracé.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/seed.ts` | `tracer(...)` (LETTER / UNLETTER) et `delettrer(...)` ; appels `paire("FAC-1001"…)`, `paire("FF-5050"…)`, `delettrer("LOY-202601"…)` |
| `src/lib/__tests__/demoDelettrage.test.ts` (nouveau) | 8 tests |
| `src/lib/__tests__/demoLettrageDate.test.ts` | garde P160 recalée : trois lettrages, dont un défait |

## Mesures

- traces de lettrage de la démonstration : **4** au total — `LETTER A`
  (2026-01-28), `LETTER P` (2026-01-25), `LETTER D` (**2026-01-20**),
  `UNLETTER D` (**2026-01-27**) ;
- textes : « 2 ligne(s) lettrées : D » puis « 2 ligne(s) délettrée(s) : D », les
  mêmes deux lignes des deux côtés ;
- lignes `LOY-202601` (ACH-0001) et `VIR-202601` (BAQ-0002) : `letter` **null**,
  `letteredAmount` **null** après le geste ;
- paire équilibrée : `250 000` au crédit d'un côté, `250 000` au débit de l'autre ;
- FEC : ces lignes sortent avec `EcritureLet` **vide** et `DateLet` **vide** ;
- contrôle du lettrage : toujours **4** lignes lettrées, **4** datées, niveau
  **ok** — le délettrage ne fabrique pas de ligne lettrée fantôme.

## Gardes exécutées en échec

| Injection | Rouges |
|---|---|
| trace `UNLETTER` supprimée **et** lettres laissées posées après le geste | **7** (P163) **+ 3** (P160) |
| restauration | **8/8** et **8/8** |

## Vérifications

`tsc --noEmit` 0 erreur · `vitest` **1681/1681** (153 fichiers) · `npm run verify`
vert (conflits, `tsc`, trois audits, tests, build 12,84 s / 2 625,31 kB, gzip
745,47) · `audit:dead` **972 exports, 828 vivants, 105 de test seul, 0 inutile,
0 mort** · `audit:aria` **0** · `audit:tables` **0**.

## Reste

- le délettrage de démonstration est **total** : le cas « délettrage partiel »
  (rendre 300 000 sur 590 000) n'est pas montré ;
- les traces de la démonstration restent **non chaînées** (`seq`, `prevHash`,
  `hash` absents) : elles ne sont pas scellées par la chaîne d'audit ;
- la démonstration ne montre pas un **relettrage** après délettrage (troisième
  trace sur le même code), ni la règle « c'est la trace la plus récente qui date
  la ligne » ;
- aucune trace ne porte de **motif** : le journal dit qu'on a défait, pas pourquoi.
