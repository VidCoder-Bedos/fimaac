# P72 — Les en-têtes d'une balance : une seule détection

> Prompt archivé avant exécution, 28/11/2026. Lot P72.

## Le constat

Trois lots de suite (P69, P70, P71) ont laissé la même limite écrite : « la
détection de colonnes reste double entre `balance6` et `balanceImport` ». La
mesure le confirme — deux détecteurs, deux vocabulaires, deux vérités sur la
même ligne d'en-têtes :

| En-tête | `balanceImport` | `balance6` |
|---|---|---|
| `Compte · Libellé · Montant` | colonne signée 2 ✓ | **aucun** en-tête reconnu → **position supposée** (SD 2, SC 3, SD N-1 4, SC N-1 5) |
| `Compte · Libellé · Balance` | colonne signée 2 ✓ | idem — position supposée |
| `Account · Name · Debit · Credit` | code 0, libellé 1, débit 2, crédit 3 ✓ | code/libellé non reconnus → **position supposée** |
| `Compte · Libellé · Débit N-1 · Crédit N-1` | lit 2 et 3 **comme N** | aucune colonne |

Conséquence : un tableur qui écrit `Montant` ou qui parle anglais est lu de
travers par l'onglet *Balance 6 colonnes* — il ne reconnaît pas la ligne
d'en-têtes et applique la disposition historique. Et une colonne **N-1** lue
comme N n'est pas une nuance d'affichage : c'est un chiffre faux au bilan.

## La décision

**Une lecture d'en-tête, deux projections.** `src/lib/balanceEntetes.ts`
(`detecterEntetesBalance`, `chercherEntetesBalance`) réunit le vocabulaire :
français et anglais, abréviations `SD`/`SC`, soldes par côté, mouvements,
colonnes **signées** (`Montant`, `Balance`, `Solde`), et une **période par
colonne** (N / N-1). Chaque lecteur projette ensuite :

- `balanceImport` → cinq colonnes (`debit`, `credit`, `solde`, `soldeDebit`,
  `soldeCredit`) : il ne lit qu'un exercice, les colonnes N-1 ne le concernent pas ;
- `balance6` → huit colonnes, en préférant les **soldes par côté**, puis les
  mouvements, puis la colonne signée — et plus jamais une position supposée
  quand un en-tête a été reconnu.

`normalizeHeader` vit désormais dans ce module et les deux lecteurs le
ré-exportent : une seule normalisation, vérifiée **par référence**.

## Le garde-fou

`balanceEntetes.test.ts` : le vocabulaire est reconnu des deux côtés (7
en-têtes) ; **N-1 n'est jamais lu comme N** (le lecteur à deux exercices ne
prétend pas avoir lu l'exercice courant) ; `Montant` et les en-têtes anglais ne
retombent plus sur une position supposée ; `Montant N-1` est lu comme N-1 ; les
deux lecteurs donnent les **mêmes totaux N** sur la même grille ; et une garde
sur le source : le vocabulaire des en-têtes n'existe que dans un fichier.

## Critères d'acceptation

- `Compte · Libellé · Montant` : `balance6` lit `layout = "solde"`, deux lignes,
  `4011` −5 000 au crédit / `4111` +5 000 au débit ;
- `Account · Name · Debit · Credit` : `balance6` lit `code 0, label 1, débit 2,
  crédit 3`, `layout ≠ "positionnel"` ;
- `Compte · Libellé · Débit N-1 · Crédit N-1` : `balance6` rend `ok: false` et
  **zéro ligne** (il ne lit pas N-1 comme N) ;
- `SD` / `SC` reconnus comme soldes par côté ;
- les 749 tests passent, dont les 743 antérieurs sans retouche ;
- dossier de démonstration inchangé (TVA 2 473 332, IS dû 201 900, actif =
  passif 27 960 921).

## Les mesures

| En-tête | Avant (`balance6`) | Après |
|---|---|---|
| `Compte · Libellé · Montant` | position supposée, **0 ligne lue** | `layout = "solde"`, **2 lignes**, signe respecté |
| `Compte · Libellé · Balance` | position supposée | `layout = "solde"`, 2 lignes |
| `Account · Name · Debit · Credit` | position supposée | `entetes`, débit 2 / crédit 3, 2 lignes |
| `Compte · Libellé · Débit N-1 · Crédit N-1` | aucune colonne, lecture muette | `ok: false`, **0 ligne**, refus explicite |
| `Montant · Montant N-1` | position supposée | `soldeN = 2`, `soldeN1 = 3`, **2 lignes N-1** |
| `SD · SC` | reconnus (déjà) | reconnus par la lecture unique |

## Les vérifications

- `npx tsc --noEmit` : **0 erreur**.
- `npx vitest run` : **749/749** (74 fichiers, 6 nouveaux ; les 743 antérieurs
  passent sans retouche).
- `npx vite build` : **11,49 s** (2 486,14 kB, −0,18 kB).
- `npm run check:conflicts` : propre.
- Dossier de démonstration inchangé : TVA 2 473 332, IS dû 201 900, crédit
  318 100, actif = passif 27 960 921.

## Ce qui reste ouvert

- **Le repli positionnel demeure**, pour les fichiers sans aucun en-tête : il
  est annoncé par un avertissement, il n'est pas supprimé — le supprimer
  reviendrait à refuser les balances « nues » que des cabinets envoient encore.
- **Une seule période à la fois** : `balance6` lit N et N-1, pas N-2 ; un état
  comparatif sur trois exercices n'est pas couvert.
- **Le vocabulaire reste une liste** : un cabinet qui écrit « Mouvements
  débiteurs » ou « Encours créditeur » sera reconnu par les motifs, pas par une
  liste exhaustive — la liste est dans un seul fichier, donc extensible sans
  risque de divergence.
