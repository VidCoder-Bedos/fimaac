# P133 — Un encours réglé ne vieillit plus

> Suite de P132 : l'échéance est désormais juste, mais la balance âgée comptait
> encore des factures **payées mais non lettrées**.

## Le défaut, mesuré

`agedBalance` ne regardait qu'un drapeau : `!line.letter`. Tant qu'un règlement
n'était pas lettré **à la main** contre sa facture, la facture restait ouverte de
son montant **entier** et vieillissait :

- un client qui paie comptant apparaissait trois mois plus tard en « 61-90 j » ;
- le **total** de la balance âgée ne tombait pas sur le solde réel des comptes
  411 / 401 — alors que ce solde, lui, était juste (le règlement y est).

L'écran affichait donc un encours que le compte du tiers ne portait plus.

## La règle

> **Le règlement le plus ancien éteint la facture la plus ancienne.**

(compensation FIFO par échéance — la convention des balances âgées à défaut de
lettrage explicite). Trois conséquences, toutes mesurables :

1. une facture **intégralement** réglée ne laisse rien ouvert : le tiers sort de
   la balance âgée ;
2. une facture **partiellement** réglée reste ouverte **de son reste, à son
   échéance d'origine** : c'est ce reste, et lui seul, qui vieillit ;
3. un **trop-perçu** reste ouvert en négatif, en « non échu » : c'est une avance,
   pas un zéro.

Seules les lignes **non lettrées** sont compensées : un lettrage explicite reste
souverain.

## Livré

- `src/lib/compensationOuverts.ts` (nouveau, pur) — `compenserOuverts` (FIFO,
  stable, sans mutation de l'entrée, restes triés par échéance) ;
  `OuvertCompensable` **interne**.
- `src/lib/ledger.ts` — `agedBalance` remplace les lignes par leurs restes
  compensés et calcule tranches, total et détail sur ceux-ci.
- `src/pages/Financials.tsx` — sous-titre « Encours nets des règlements non
  lettrés (compensation FIFO par échéance) — l'âge se compte à partir de
  l'échéance ».
- `src/lib/__tests__/compensationOuverts.test.ts` — 13 tests.

## Mesures

- Facture 1 000 000 (31/01) + règlement −1 000 000 → **aucun reste**.
- Règlement de 400 000 → reste **600 000**, échéance **31/01** conservée.
- 500 000 reçus sur deux factures (500 000 du 31/01, 700 000 du 31/03) → seul le
  reste du 31/03 (700 000) subsiste.
- Règlement de 600 000 sur factures de 300 000 + 500 000 → reste **200 000** sur
  la seconde.
- Trop-perçu : facture 300 000, règlement 500 000 → **−200 000** ouvert.
- Ordre d'entrée indifférent ; entrée non modifiée.
- Sur la démo de test : facture du 10/01 + règlement du 10/02 → **tiers absent** ;
  règlement partiel → reste **600 000** en « +90 j » ; avance échéance future →
  **−250 000** en « Non échu ».
- Garde vérifiée **en échec** : compensation court-circuitée dans `agedBalance` et
  restes partiels conservés dans la fonction pure → **10 tests** tombent ;
  restauré → 13/13.

## Cycle

`tsc` 0 · `vitest` **1371/1371** (128 fichiers, 13 nouveaux) · build 12,93 s /
2 581,59 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne**
(920 exports, 104 de test seul) · `audit:aria` **0** (239 contrôles, 295 boutons).

## Reste

- La compensation est **globale par tiers**, pas par facture : un règlement peut
  éteindre une facture qu'il ne visait pas (c'est le prix du FIFO sans lettrage).
- L'échéancier (`echeancier`) liste toujours les pièces une à une, non
  compensées : deux écrans, deux lectures du même encours.
- Pas de lettrage partiel explicite : le reste d'une facture ne peut pas être
  lettré à son tour depuis l'écran.
