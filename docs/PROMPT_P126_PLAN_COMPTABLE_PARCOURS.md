# P126 — Le plan comptable se parcourt, et le parcours suit l'écran

> Troisième et dernier tableau du motif ouvert en P124. Ce lot referme la
> promesse « navigation par flèches dans les tableaux » : après lui, plus aucun
> tableau du dépôt n'a d'action de ligne réservée à la souris — et un test le
> vérifie sur toutes les pages.

## Le défaut, mesuré

Le plan comptable (`ChartView`) range les comptes en **huit classes repliables**
et les filtre par une recherche. Ses lignes s'ouvraient **au double-clic
seulement** : ni `tabIndex`, ni `onKeyDown`. C'était le même défaut qu'en P124,
sur un tableau qui pose une difficulté de plus.

## La difficulté propre à ce tableau

Les lignes ne sont pas une liste : elles sont **repliées** dans huit sections et
filtrées. Un parcours qui suivrait la liste complète enverrait le focus dans une
ligne repliée — **la ligne changerait, l'écran non**.

D'où la règle de ce lot, qui déborde l'accessibilité :

> **Le clavier parcourt ce qui est affiché, pas ce qui existe.**

`comptesAffiches(accounts, classeOuverte, q)` rend l'ordre affiché — classes 1 à 8,
code croissant, restreint à la classe ouverte, ou **toutes** quand une recherche
est active (chercher ouvre ce qu'on cherche, sinon on ne trouverait rien dans une
classe repliée).

## Livré

- `src/lib/planComptableVisible.ts` (nouveau, pur) — `comptesAffiches`.
- `src/pages/Accounting.tsx` — `ChartView` : rang de chaque compte dans les lignes
  affichées, `tabIndex` mobile, `onFocus`, `onKeyDown`, `Entrée` n'ouvre que les
  comptes **imputables** (les titres n'ont pas de fiche), `aria-label` par classe,
  `title` réécrit (« Flèches pour parcourir, Entrée (ou double-clic)… »).
- `src/lib/__tests__/planComptableVisible.test.ts` — 12 tests.

## Mesures

- Classe 4 ouverte sur un plan de test → `["401", "4111"]` ; classe 1 → `["101", "102"]`.
- Aucune classe ouverte → `[]` (rien à parcourir, donc rien de tabulable).
- Recherche `"01"` avec la classe 4 ouverte → `["101", "401", "601", "701"]` —
  la recherche traverse les classes, le parcours avec elle.
- Un compte d'une classe repliée **n'est pas** dans le parcours.
- Tri par classe puis code quel que soit l'ordre d'entrée ; la liste reçue n'est
  pas modifiée.
- Garde vérifiée **en échec** : `tabIndex` retiré, `comptesAffiches` privé de la
  recherche et appelé sans la règle « toutes classes » → **5 tests** tombent ;
  restauré → 12/12.
- **Test de dépôt** : toute ligne `<tr>` portant `onDoubleClick` doit porter
  `onKeyDown` et `tabIndex` — balayage de `src/pages/*.tsx` (24 fichiers), zéro
  fautif.

## Cycle

`tsc` 0 · `vitest` **1291/1291** (122 fichiers, 12 nouveaux) · build 12,31 s /
2 577,18 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne**
(903 exports, 105 de test seul) · `audit:aria` **0** (238 contrôles, 293 boutons).

## Reste

- Le **grand livre** mono-compte n'a pas d'action de ligne : il garde la
  navigation native (rien à ouvrir, donc rien à promettre).
- `PageUp`/`PageDown` non détournés.
- Les tableaux de la liasse, eux aussi sans action de ligne, restent natifs.
