# P146 — Le grand livre se coche, mais son solde ne se découpe pas

> Dernier tableau de Comptabilité sans sélection, après le journal (P96), la
> balance (P123), les tiers (P139) et le plan comptable (P142). Il a pourtant une
> colonne que personne d'autre n'a : le **solde courant**. C'est elle qui
> interdit de recopier ici les lots des autres écrans.

## Le défaut, mesuré

| Constat | Conséquence |
|---|---|
| aucune case, ni en-tête ni ligne, dans `LedgerView` | les 200 mouvements d'un 411 ne se rassemblaient qu'à la main dans le CSV entier |
| aucune action « le lot de ces lignes, avec leur pièce » | l'auditeur exportait le compte, puis découpait dans un tableur |
| le seul export existant porte **7 colonnes dont le solde** | un sous-ensemble avec des soldes troués aurait menti |

## La règle

> **Une sélection de grand livre ne filtre rien — et n'emporte pas de solde.**

Trois conséquences, toutes tenues par des tests :

1. les **totaux**, le **solde final** et l'**export du compte** restent ceux du
   compte entier : cocher trois lignes ne change pas le grand livre ;
2. l'export d'une sélection a **cinq colonnes** — date, **numéro d'écriture**,
   libellé, débit, crédit — parce que c'est le numéro qui ramène à la pièce ;
3. **une écriture peut apparaître deux fois** dans un grand livre mono-compte
   (contre-passation) : la sélection porte sur la **ligne**, et la barre compte
   les **écritures distinctes** pour le dire.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/selectionGrandLivre.ts` | `resumeSelectionGrandLivre`, `csvGrandLivreCoches` (5 colonnes, sans solde), `phraseSelectionGrandLivre` |
| `src/pages/Accounting.tsx` | case d'en-tête indéterminable, case par ligne nommée « Sélectionner la ligne *n° du date* », Échap, barre (lignes / écritures / débit / crédit / bornes / « sans solde : une sélection n'est pas un relevé »), « Exporter la sélection » |
| `src/lib/__tests__/selectionGrandLivre.test.ts` | 14 tests |

## Mesures

- rien de coché → résumé `{0, 0, 0, 0, 0, null, null}` et **phrase vide** ;
- `l1 + l2` → débit `100 000`, crédit `40 000`, bornes `05/03 → 10/04` ;
- contre-passation `l3a + l3b` → **2 lignes, 1 écriture** ;
- `l1` visible, `l2` hors période → « 2 lignes cochées · 1 affichée(s) seulement · 1 écriture » ;
- en-tête : cocher les 2 lignes d'une période donne `partielle` sur le compte entier, et un second clic décoche **exactement** ces deux lignes ;
- CSV sélection : `"Date";"N° écriture";"Libellé";"Débit";"Crédit"` (5 colonnes, **aucun** « solde »), lignes `"2026-05-02";"OD-003";"Rectification";"5000";"0"` et `…;"0";"5000"` pour la paire ;
- CSV du compte, lui, garde `"Solde"` et `"Sens"` (7 colonnes) ;
- démonstration : sur **tous** les comptes mouvementés, cocher tout ne change ni le débit ni le crédit du compte, et `5` colonnes de sélection contre `7` de compte.

## Gardes exécutées en échec

| Injection | Résultat |
|---|---|
| le résumé compte les **lignes** au lieu des écritures + en-tête CSV avec colonne « Solde » | **2 rouges** |
| les totaux de l'écran réduits à la sélection | **1 rouge** |
| (les deux ensemble) | **4 rouges** |
| restauration | **14/14** |

## Vérifications

`tsc --noEmit` 0 erreur · `vitest` **1542/1542** (141 fichiers) · build 12,30 s /
2 603,23 kB (gzip 739,63) · `check:conflicts` propre · `audit:dead` **954 exports,
0 mort, 0 interne, 105 de test seul** · `audit:aria` **0** (249 contrôles, 303 boutons).

## Reste

- la sélection du grand livre **n'est pas publiée** pour la palette ⌘K (comme
  celles de la balance, des tiers et du plan) : la promesse 12 reste ouverte ;
- les tableaux de la **liasse** gardent leur navigation native ;
- pas de « cocher les lignes d'une écriture » d'un clic (il faut cocher les deux
  lignes d'une contre-passation une à une).
