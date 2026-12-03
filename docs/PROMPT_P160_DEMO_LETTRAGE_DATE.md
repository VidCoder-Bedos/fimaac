# P160 — Le lettrage de la démonstration est daté comme un vrai

> Reste de l'inventaire : « lettrage de démo sans trace d'audit (FEC sans date de
> lettrage) ». Mesure avant d'écrire, sur l'export FEC du dossier de démonstration.

## Le défaut, mesuré

La P152 avait lettré deux paires de pièces **en écrivant directement sur les
lignes** (`letter`, `letteredAmount`), sans passer par le geste `letterLines`.
Conséquence mesurée sur le FEC du dossier démo :

> « Lettrage et date de lettrage — **4 ligne(s) lettrée(s) ; 0 datée(s)** … 4 sans
> date (code réutilisé ou historique) — le code est exporté, la date reste vide. »

| Constat | Effet |
|---|---|
| 4 lignes portent `EcritureLet` (`A`, `P`) | la démonstration montre un lettrage |
| **aucune** trace `LETTER` dans le journal d'audit | rien ne dit quand ni par qui |
| `DateLet` vide sur les 4 lignes | la démonstration produisait l'écart qu'elle prétend expliquer |
| le contrôle FEC reste en `warning` | l'export du dossier de référence est signalé comme douteux |

Second défaut découvert en écrivant : la phrase du contrôle finissait **toujours**
par « — le code est exporté, la date reste vide », même quand **toutes** les
lignes étaient datées. Une réserve qui ne s'applique pas est une réserve fausse.

## La règle

> **Une démonstration lettre comme le produit lettre : avec une trace, datée.**

- `paire()` (seed) écrit une trace `LETTER` par code, à la **date du règlement**
  qui solde la pièce (`VIR-20252` → `2026-01-28` ; `VIR-20251` → `2026-01-25`) ;
- la trace **nomme ses lignes** (`resumerLettrage`, règle P138) : le journal
  affiche « 2 ligne(s) lettrées : A » sans identifiants machine ;
- `DateLet` du FEC se remplit depuis cette trace, par ligne ;
- le contrôle du FEC ne porte la réserve « la date reste vide » **que s'il manque
  une date**.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/seed.ts` | `paire()` écrit une trace `LETTER` datée et nommée, par code |
| `src/lib/fec.ts` | le contrôle de lettrage ne réserve plus quand tout est daté |
| `src/lib/__tests__/demoLettrageDate.test.ts` (nouveau) | 8 tests (traces, lignes nommées, dates, FEC, contrôle, contrôle négatif) |

## Mesures

- démonstration : `2` traces `LETTER` (`A`, `P`), `entity: JournalEntryLine`,
  `after` portant `lignes: ` , `before: null`, `ip: 127.0.0.1` ;
- `texteSansRefs(trace A)` = **« 2 ligne(s) lettrées : A »** ;
- `resolveLetteringDates` → `A: 2026-01-28`, `P: 2026-01-25`, **aucun** code ambigu ;
- FEC : `FAC-1001` et `VIR-20252` sur `4111` → `A` + `20260128` ;
  `FF-5050` et `VIR-20251` sur `4011` → `P` + `20260125` ;
- contrôle : « 4 ligne(s) lettrée(s) ; 4 datée(s) (4 par la trace de leur propre
  ligne, 0 par un code de lettrage unique) — chaque ligne lettrée porte sa date de
  lettrage. », niveau **ok** ;
- contrôle négatif (traces retirées) : « 0 datée(s) », réserve « la date reste
  vide », niveau **warning** — la phrase suit les faits.

## Gardes exécutées en échec

| Injection | Rouges |
|---|---|
| trace `LETTER` retirée du seed **et** réserve du contrôle rendue inconditionnelle | **6** |
| restauration | **8/8** |

## Vérifications

`tsc --noEmit` 0 erreur · `vitest` **1657/1657** (150 fichiers) · `npm run verify`
vert (conflits, `tsc`, trois audits, tests, build 13,76 s / 2 619,83 kB, gzip
743,54) · `audit:dead` **969 exports, 825 vivants, 105 de test seul, 0 inutile,
0 mort** · `audit:aria` **0** · `audit:tables` **0**.

## Reste

- les deux traces de démonstration ne sont **pas chaînées** (`seq`, `prevHash`,
  `hash` absents) : comme les deux logs déjà présents dans le seed, elles
  n'appartiennent pas à la chaîne scellée par le geste d'audit ;
- **aucune trace de délettrage** dans la démonstration : le cas « lettré puis
  délettré » n'est pas montré, alors que le produit sait l'écrire (P138) ;
- la date de lettrage retenue est celle du **règlement** : le seed ne montre pas
  un lettrage fait plus tard, ni un lettrage de fin d'exercice ;
- les codes `A` et `P` restent tracés **une seule fois** : le cas « code réutilisé
  sur deux comptes » (`codesAmbigus`) n'existe pas dans la démonstration.
