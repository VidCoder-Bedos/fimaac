# P134 — L'échéancier lit le même encours que la balance âgée

> Suite de P133 : la balance âgée ne fait plus vieillir un encours réglé — mais
> l'onglet Échéancier, lui, continuait de proposer la facture payée.

## Le défaut, mesuré

`echeancier` listait **chaque ligne non lettrée** séparément, sans compensation :

- une facture **entièrement réglée** restait « à recevoir », montant plein ;
- la même facture **partiellement** réglée y figurait pour son montant d'origine ;
- une avance (règlement sans facture) apparaissait comme une pièce à recevoir
  positive, indistincte d'une facture.

Deux écrans, deux lectures du **même** encours : la balance âgée disait 0, la page
« Échéancier » disait 1 000 000.

## La règle

> **Un encours se lit de la même façon partout.** L'échéancier applique la même
> compensation FIFO par tiers que la balance âgée (P133) et la même échéance
> (P132) : la facture soldée disparaît, la facture partiellement réglée ne figure
> que pour son reste, l'avance reste en négatif.

`days` garde son sens d'écran — **jours restants** (positif = à venir), donc
`overdue === days < 0` — pour ne pas retourner la colonne « Statut » ni l'export.

## Livré

- `src/lib/compensationOuverts.ts` — `ref?` sur `OuvertCompensable` : le reste
  d'une facture retrouve sa pièce à l'écran.
- `src/lib/ledger.ts` — `echeancier(entries, tiers, now)` groupe par tiers, passe
  par `compenserOuverts`, recalcule `days` depuis `joursDeRetard` ; `daysUntil`
  n'est plus utilisé ici.
- `src/lib/__tests__/echeancierCompense.test.ts` — 12 tests.

## Mesures

- Facture 1 000 000 + règlement −1 000 000 → **rien**.
- Règlement de 400 000 → **une** ligne, 600 000, pièce `F1`, échéance 10/01.
- 500 000 reçus sur deux factures (500 000 du 31/01, 700 000 du 31/03) → seule
  `F2` (700 000) reste.
- `days` : facture du 10/01 au 20/04 → `-100` et `overdue` vrai ; facture du
  10/05 → `20` et non en retard.
- Ligne **lettrée** jamais proposée ; ligne d'un **autre tiers** ignorée ; avance
  de 300 000 → ligne à `-300 000`.
- Tri par échéance conservé.
- Garde vérifiée **en échec** : compensation retirée de `echeancier` (lignes
  brutes) → **4 tests** tombent ; restauré → 12/12.

## Cycle

`tsc` 0 · `vitest` **1383/1383** (129 fichiers, 12 nouveaux) · build 11,78 s /
2 581,81 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne**
(920 exports, 104 de test seul) · `audit:aria` **0** (239 contrôles, 295 boutons).

## Reste

- L'échéancier reste **global par dossier** : pas de filtre par tiers ni par
  période depuis l'écran.
- Une facture partiellement réglée apparaît une fois, pour son reste, mais l'écran
  ne montre pas **quel** règlement l'a éteinte (le détail FIFO n'est pas exposé).
- Pas de lettrage partiel explicite : le reste d'une facture ne peut pas être
  lettré à son tour.
