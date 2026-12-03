# P159 — Une écriture se coche d'un clic

> Reste de l'inventaire : « grand livre : pas de “cocher l'écriture entière” d'un
> clic ». Mesure avant d'écrire.

## Le défaut, mesuré

Le grand livre affiche **une ligne par mouvement** (règle P128 : l'ordre du
journal, un solde par ligne). Une écriture dont deux lignes portent sur le même
compte y apparaît donc deux fois — c'est le cas courant d'une contre-passation,
d'un achat et de son règlement sur `4011` :

| Démonstration (seed) | Comptes à deux lignes dans une même écriture |
|---|---|
| `ACH-202601` … `ACH-202612`, `VIR-202601` … `VIR-202612` | **24 écritures**, chacune **2 lignes** sur `4011` |

Or l'écran ne proposait que deux cases à cocher — **une par ligne** et **toutes
les lignes affichées**. Cocher une écriture de deux lignes demandait donc deux
clics, sans rien qui dise qu'on avait oublié la seconde ; et une fois une seule
ligne cochée, aucun geste ne venait la compléter.

## La règle

> **Ce qui a été saisi ensemble se coche ensemble.**

- `lignesDeLEcriture(mouvements, entryId)` nomme les lignes d'une écriture ;
- `etatEcriture(selection, ids)` distingue **toutes / partielle / aucune** ;
- `basculerEcriture` coche l'écriture entière, la décoche si elle l'était déjà, et
  **complète** une écriture partielle — un clic ne jette jamais le travail déjà
  fait ;
- le bouton de la ligne annonce ce qu'il fera : « Cocher l'écriture entière
  (2 lignes) », « Compléter l'écriture (2 lignes) », « Décocher l'écriture
  entière (2 lignes) » ;
- la sélection reste **celle des lignes** (P146) : rien ne change pour les
  totaux, le solde ni l'export ; le bouton n'apparaît que sur une écriture de
  **plus d'une ligne** dans le compte affiché ;
- il ne vole pas le geste clavier de la ligne (`stopPropagation`), et il porte un
  `aria-label` : le nom du bouton est la phrase entière, pas un « + ».

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/selectionGrandLivre.ts` | `lignesDeLEcriture`, `EtatEcriture`, `etatEcriture`, `basculerEcriture`, `libelleBoutonEcriture` |
| `src/pages/Accounting.tsx` | bouton par écriture dans la colonne « N° » (✓ / ± / +) |
| `src/lib/__tests__/selectionGrandLivre.test.ts` | 8 tests P159 (dont la garde de source et la présence du cas dans la démo) |

## Mesures

- `lignesDeLEcriture` sur la contre-passation `e3` → `["l3a", "l3b"]` ;
- `etatEcriture` : `∅` → `aucune`, `{l3a}` → `partielle`, `{l3a,l3b}` → `toutes` ;
- un clic sur `∅` → `{l3a, l3b}` ; un clic sur `{l3a, l3b}` → `∅` ;
- un clic sur `{l3a}` → `{l3a, l3b}` (complète, n'efface pas) ;
- la sélection d'origine n'est pas mutée (`new Set`), les autres écritures sont
  intactes ;
- démonstration : **24** écritures portent deux lignes sur `4011` (le bouton se
  voit donc dès le premier dossier) ;
- garde de source : l'écran appelle `lignesDeLEcriture`, `basculerEcriture`,
  `libelleBoutonEcriture` et stoppe la propagation.

## Gardes exécutées en échec

| Injection | Rouges |
|---|---|
| `basculerEcriture` qui ne fait qu'ajouter (plus de décochage) **et** bouton retiré de l'écran | **2** |
| restauration | **22/22** |

## Vérifications

`tsc --noEmit` 0 erreur · `vitest` **1649/1649** (149 fichiers) · `npm run verify`
vert (conflits, `tsc`, trois audits, tests, build 14,07 s / 2 619,44 kB, gzip
743,30) · `audit:dead` **969 exports, 825 vivants, 105 de test seul, 0 inutile,
0 mort** · `audit:aria` **0** (le nouveau bouton est nommé) · `audit:tables`
**56 / 56 / 261 portées / 0 anomalie**.

## Reste

- le bouton ne s'affiche **que dans le grand livre** : le journal (P96) et la
  balance (P123) cochent encore ligne par ligne, même quand une écriture y porte
  plusieurs lignes affichées ;
- les lignes d'une même écriture **sur des comptes différents** ne sont jamais
  visibles ensemble dans un grand livre mono-compte : le geste n'y change rien ;
- aucun raccourci clavier (Maj+clic, `Ctrl+A` sur l'écriture) : le geste reste un
  clic sur le bouton ;
- la sélection n'est pas conservée au rechargement (P108 : mémoire d'onglets
  volatile).
