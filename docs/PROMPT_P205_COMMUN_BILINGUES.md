# P205 — Les composants partagés parlent la langue du dossier

> Ce lot ne traite aucun écran : il traite ce que **tous** les écrans affichent.
> L'en-tête de tableau triable, les graphiques vides, la coquille (bandeau démo,
> notifications, panneau d'erreur), le bandeau de stockage, la carte d'amorçage
> et la consultation de compte sont dans le chemin de chaque page. Tant qu'ils
> parlent français, une page traduite garde des trous français.

## Le défaut, mesuré

| Fichier | accents hors commentaires (avant) |
|---|---|
| `src/components/AccountInquiry.tsx` | **22** |
| `src/components/ErrorBoundary.tsx` | **16** |
| `src/components/AppLayout.tsx` | **3** |
| `src/components/SortableTh.tsx` | **2** |
| `src/components/charts.tsx` | **2** |
| `src/components/StorageNotice.tsx` | **2** |
| `src/components/OnboardingCard.tsx` | **1** |
| **total** | **48** |

Le décompte par accent sous-estimait le travail : les phrases **sans accent**
(« Tout marquer lu », « TOTAUX », « Jnl ») ne se voyaient pas au thermomètre.

## La règle

> **Un composant partagé ne choisit pas sa langue : il la lit au rendu.**

- **clé, pas mot** — les quatre textes de `SortableTh` (trois infobulles), les
  deux « Aucune donnée » des graphiques, le panneau d'erreur, le bandeau de
  stockage et la consultation de compte passent par `commun.*` ;
- **un `aria-label` se traduit** (P202) : « Filtrer les mouvements par tiers »
  et « Mouvements du compte, écriture par écriture » sont des phrases lues ;
- **une heure suit la langue** (P204) : `toLocaleTimeString` prend `en-GB` /
  `fr-FR` selon le lecteur, comme un montant ;
- **une classe lit quand même** : `ErrorBoundary` n'a pas de hook, la langue est
  lue au rendu par `langueDuDossier()` — la même fonction que partout (P197) ;
- **une place se remplit à l'affichage** (P202) : `{titre}` dans
  `commun.notification.nonLue`, `{n}` dans `commun.compte.totaux`,
  `{fait}/{total}` dans `commun.onboarding.titre`.

## Livré

- **46** clés `commun.*` × 2 langues : tri (3), vide (1), bandeau démo (1),
  notifications (4), panneau d'erreur (6), consultation de compte (15),
  stockage (4), amorçage (1), export (2), totaux (1) et les **huit** en-têtes de
  colonne réutilisables (`date`, `journal`, `piece`, `libelle`, `debit`,
  `credit`, `solde`, `jnl`) ;
- l'export CSV de `AccountInquiry` porte ses en-têtes dans la langue du lecteur
  — un fichier ouvert par un humain, pas une trace de journal (P195/P198) ;
- `communBilingue.test.ts` (12 tests) ;
- plafond des fichiers d'écran **2 265 → 2 217**.

## Ce qui reste en dur

- `Toaster` garde un `×` : un compteur, pas une phrase (nommé dans le test) ;
- les messages de `storageMessage()` (« Stockage local presque saturé »…) et
  les étapes de `onboarding.ts` viennent de bibliothèques, pas du composant :
  ils entrent dans le lot des **bibliothèques** (reste nommé).

## Gardes

| Mutant | Rouges (suite complète, 2 080 tests) |
|---|---|
| « Trier sur cette colonne » remis en dur | **2** (phrase retirée revenue · clé devenue morte) |
| « Aucune donnée » remis en dur dans `charts` | **6** (accent · phrase retirée · huit fichiers à zéro · trois plafonds : P198, P204, P205) |
| `toLocaleTimeString("fr-FR")` figé | **1** |
| `commun.compte.soldeDebiteur` en anglais recopié du français | **1** |

Restauré → **12/12**, suite **2080/2080**.

> **Correction (PR #221).** La première rédaction annonçait 1 · 3 · 1 · 1 : les
> deux premiers chiffres venaient d'une sortie tronquée à quelques lignes. Les
> quatre mutants ont été rejoués contre la **suite complète**, et ce sont ces
> relevés qui sont écrits ici. Même correction pour le reste à faire : il
> reste **19** fichiers d'écran non convertis (30 fichiers portaient un accent
> avant le lot, 23 après, dont quatre restes assumés — des données ou un
> caractère, pas des phrases : `Missions` 3 (les types stockés `révision` et
> `clôture`), `Obligations` 1 (`Aïd el-Fitr`), `Operations` 1 (`Lomé`),
> `Toaster` 1 (`×`)) — et non 26.

Deux gardes de source nouvelles : les `aria-label` sont des clés (quatre
assertions), et le panneau d'erreur lit la langue au rendu.

## Vérifications

`tsc --noEmit` 0 · `vitest` **2080/2080** (194 fichiers) · `npm run verify` vert ·
build 13,09 s / 2 757,97 kB (gzip 782,11) · `audit:dead` **1053 / 907 / 107 / 0 / 0** ·
`audit:aria` **0** · `audit:tables` **0** (56 tableaux, 261 `<th>`) ·
`audit:trace` **113 / 108 / 5**.
