# P152 — Le dossier de démonstration est lettré

> Reste noté en P151 : « le dossier démo n'a **aucun** lettrage ». Conséquence
> mesurée : la colonne « Lettrage » du grand livre, les badges vert/ambre et
> l'export `A (60000/100000)` n'avaient rien à montrer ; l'écran de lettrage
> s'ouvrait sur « tout est à lettrer ».

## Le défaut, mesuré

| Constat (avant ce lot) | Conséquence pour qui découvre le produit |
|---|---|
| `seed.ts` ne pose **jamais** `line.letter` | l'écran de lettrage ne montre aucun groupe lettré |
| aucune ligne partielle (`letteredAmount`) | la fonctionnalité de la P150 est invisible en démonstration |
| le grand livre de `4111`/`4011` affiche une colonne « Lettrage » vide | la P151 n'a rien à prouver sur le dossier d'exemple |
| l'écart de la balance âgée n'a jamais de motif « lignes lettrées » | la réconciliation (P140) ne montre qu'un seul de ses trois cas |

## La règle

> **Une démonstration montre ce que le produit sait faire — sans déplacer un
> chiffre.**

Deux paires, et deux seulement, toutes deux **équilibrées** (débit = crédit) pour
que la balance âgée, l'échéancier et le rapprochement ne bougent pas :

- `A` — la vente `FAC-1001` (`VT-0001`, 4111 débit 1 180 000) et son encaissement
  (`BQ-0002`, 4111 crédit 1 180 000) : **lettrage entier** ;
- `P` — la facture fournisseur `FF-5050` (`AC-0001`, 4011 crédit 590 000) et son
  règlement (`BQ-0001`, 4011 débit 590 000) : **lettrage partiel 300 000**, des
  deux côtés, pour que le reste (290 000 de chaque côté) s'éteigne par
  compensation et que l'exemple reste neutre.

Les lignes sont retrouvées **par référence** (`FAC-1001`, `VIR-20252`, `FF-5050`,
`VIR-20251`), jamais par index : réordonner le seed ne peut pas lettrer la
mauvaise pièce.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/seed.ts` | deux paires lettrées, après `attribuerTiersDemo`, avec la règle et sa raison écrites sur place |
| `src/lib/__tests__/lettragePartiel.test.ts` | 3 tests de démonstration **réécrits** : le partiel existe, la paire ne déplace rien, le reste s'éteint |
| `src/lib/__tests__/lettrageGrandLivre.test.ts` | le constat « aucune ligne lettrée » devient la preuve « `A` et `P (300000/590000)` se lisent au grand livre » |

## Mesures

- lignes partielles de la démo : **2**, même code `P`, montant `300 000` chacune ;
- **contrôle par différence** : le même dossier, lettrage retiré
  (`letter: null, letteredAmount: null`), donne le **même total d'encours** — la
  paire ne déplace pas un franc ;
- la fiche fournisseur concernée (`tier-fourn-1`) reste à **0** d'encours (les
  deux restes de 290 000 se compensent) ;
- grand livre `4111` : **2** mouvements `A` sans part ; grand livre `4011` :
  **2** mouvements `P` avec `lettrePartielle = 300 000`, et le CSV contient
  `"P (300000/590000)"` ;
- tout le reste de la suite (1612 tests) passe **sans retouche** — aucune
  invariance de la démo n'a bougé.

## Gardes exécutées en échec

| Injection | Résultat |
|---|---|
| paire partielle lettres deux fois la **même** référence (un seul côté lettré) | **4 rouges** |
| restauration | **35/35** sur les fichiers de lettrage |

## Vérifications

`tsc --noEmit` 0 erreur · `vitest` **1612/1612** (146 fichiers) · build 13,39 s /
2 613,08 kB (gzip 741,92) · `check:conflicts` propre · `audit:dead` **965 exports,
820 vivants, 105 de test seul, 0 interne, 0 mort** · `audit:aria` **0** (250
contrôles, 304 boutons) · `audit:tables` **0 anomalie**.

## Reste

- aucune **trace d'audit** de ces lettrages : le FEC sort `EcritureLet` avec le
  code mais sans date de lettrage (elle se lit dans l'audit, qui n'en a pas) ;
- le lettrage de démonstration n'est pas réversible depuis l'écran sans laisser
  un dossier à moitié lettré (rien ne l'empêche, rien ne le signale) ;
- les deux paires sont **équilibrées** : aucune ne montre un écart de balance
  âgée — c'est voulu ici, mais l'écran de réconciliation reste sans exemple
  d'écart « lignes lettrées » ;
- le dossier démo n'a toujours pas de **note annexe saisie à la main** (point 2
  de l'inventaire).
