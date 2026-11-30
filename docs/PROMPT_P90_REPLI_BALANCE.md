# P90 — Le repli positionnel ne devine pas le côté

> Prompt archivé avant exécution. Lot livré sur la base de la P89 (PR #104).

## Le constat

Sans ligne d'en-têtes, `balance6` retombait sur une disposition **fixe** :
« Compte · Libellé · SD N · SC N · SD N-1 · SC N-1 », quelle que soit la largeur
du fichier ; les montants étaient pris en valeur absolue (`Math.abs`), le signe
perdu. Le registre laissait ce point ouvert : « repli positionnel des balances ».

Mesure sur la base `c74ae8f` — deux fichiers voisins, deux erreurs opposées :

| Fichier sans en-tête | `balance6` | `balanceImport` |
|---|---|---|
| `Compte · Libellé · Solde signé` (3 col.), `4011 Fournisseurs -774 000` | **774 000 au débit** (signe jeté) | 774 000 au **crédit** (juste) |
| `Compte · Libellé · Débit · Crédit` (4 col.) | lu juste | **0 ligne** (« aucun compte exploitable ») |
| `Compte · Montant` (2 col.) | 0 ligne | lue comme solde signé |
| `Bonjour` / `Merci` (1 col.) | 0 ligne, message générique | 0 ligne, message générique |

Deux causes :

1. **Le signe était jeté** par le repli (`side()` = valeur absolue), donc tout
   crédit devenait un débit sur une balance signée.
2. **Un montant entier ressemble à un code de compte.** Dans `balanceImport`, la
   classification par contenu range `5 000` parmi les « codes » (`/^\d{2,12}$/`),
   donc une colonne de montants entiers n'était comptée ni comme nombre ni comme
   texte : un fichier à quatre colonnes — la forme la plus banale — ne rendait
   aucune ligne.

## La décision

> Le repli lit la **forme** du fichier ; quand elle ne permet pas de trancher, il
> refuse au lieu de deviner. Et les deux lecteurs disent la même chose du même
> fichier.

1. `balance6.ts` : le repli devient conscient de la largeur.
   - **2 ou 3 colonnes** dont la dernière est numérique → **solde signé**
     (positif au débit, négatif au crédit), annoncé comme tel ;
   - **4 à 6 colonnes** → disposition supposée historique, toujours annoncée ;
     au-delà de **six**, l'excédent est nommé et non lu ;
   - **moins de quatre colonnes sans colonne de montants** → refus explicite
     (« une balance attend au minimum Compte · Libellé · Débit · Crédit, ou trois
     colonnes dont un solde signé »).
2. `balanceImport.ts` : quand il ne reste, après le compte et le libellé, que
   **deux** colonnes numériques (montants entiers compris), l'ordre débit puis
   crédit est supposé — et dit. Une **seule** colonne numérique, même entière,
   est un solde signé. Au-delà de deux colonnes restantes, rien n'est deviné : un
   fichier à six colonnes sans en-tête reste ambigu (soldes N, N-1 ? mouvements ?).
3. Un test d'**accord** entre les deux lecteurs : sur un même fichier sans
   en-tête, soit les deux lisent les mêmes totaux, soit les deux refusent.

## Périmètre

- `src/lib/balance6.ts` (repli conscient de la forme, refus explicite, excédent
  nommé), `src/lib/balanceImport.ts` (hypothèse des deux colonnes, colonne
  unique entière), `src/lib/__tests__/balanceRepli.test.ts` (10 tests).

## Hors périmètre

- La détection d'en-têtes (P72) et les périodes (P89) ne bougent pas.
- Aucune tentative de deviner un fichier à six colonnes sans en-tête : il reste
  refusé plutôt que rangé au hasard.

## Critères d'acceptation

1. `Compte · Libellé · Solde signé` : `4011 -774 000` sort à **774 000 au
   crédit** des deux côtés ; l'avertissement dit que le signe décide.
2. `Compte · Libellé · Débit · Crédit` sans en-tête : l'import lit **2 lignes**
   (avant : 0), avec le même total que `balance6`.
3. `Compte · Montant` : lu comme solde signé par les deux lecteurs.
4. Deux colonnes sans montant, ou une colonne de texte : **refus explicite** des
   deux côtés, avec la forme attendue.
5. Sept colonnes : l'excédent est nommé dans un avertissement.
6. Une balance à six colonnes sans en-tête garde son avertissement « disposition
   supposée ».
7. `tsc`, `vitest`, `vite build`, `check:conflicts`, `audit:dead` (0 mort,
   0 interne) et `audit:aria` (0 anomalie) passent.
