# P161 — Un relevé dit d'où il part et ce qu'il totalise

> Reste de l'inventaire, ouvert depuis P129/P145 : « export du grand livre sans
> totaux ni ligne d'ouverture ».

## Le défaut, mesuré

`csvGrandLivre` écrivait **huit colonnes et rien d'autre** : une ligne par
mouvement, sans jamais dire d'où le compte partait ni ce qu'il totalisait.

Mesure sur le compte client du dossier de démonstration (`4111`, 4 mouvements) :

| Ce que le fichier disait | Ce qu'il ne disait pas |
|---|---|
| `2026-01-15 ; VTE-… ; 1 200 000 ; 0 ; … ; 1 200 000 ; D` | si `1 200 000` était **tout** le compte ou la suite d'un solde antérieur |
| le solde après **chaque** ligne | le solde **avant** la première |
| le débit et le crédit ligne à ligne | le total du débit, le total du crédit, le solde final |

Un fichier ouvert six mois plus tard affichait « Solde 1 350 000 D » sans
permettre de savoir si le compte partait de zéro ou de deux millions : relu hors
de l'écran, l'export ne se vérifiait pas lui-même.

## La règle

> **Un relevé dit d'où il part et ce qu'il totalise.**

- une ligne **« Solde d'ouverture »** avant les mouvements, dans le même format à
  huit colonnes (libellé dans la colonne *Libellé*, montant dans *Solde*, sens en
  clair) ;
- une ligne **« Totaux (N mouvements) »** à la fin : débit total, crédit total,
  solde final, sens ;
- le solde d'ouverture n'est **pas saisi** : il se déduit du premier mouvement
  (`solde après lui − (débit − crédit)`). Une valeur saisie pourrait contredire la
  ligne qui la suit ; une valeur déduite, non ;
- un export **vide** reste l'en-tête seul : sans mouvement, il n'y a pas
  d'ouverture à annoncer ;
- la **sélection cochée** (`csvGrandLivreCoches`, P146) reste un simple
  prélèvement de lignes : elle ne connaît pas le solde du compte, elle n'emporte
  donc ni ouverture ni totaux.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/grandLivreOrdre.ts` | `csvGrandLivre` : ligne d'ouverture déduite + ligne de totaux ; en-tête à huit colonnes inchangé |
| `src/pages/Accounting.tsx` | le sous-titre et l'infobulle du bouton disent ce que le fichier contient |
| `src/lib/__tests__/grandLivreReleve.test.ts` (nouveau) | 9 tests |
| `src/lib/__tests__/grandLivreOrdre.test.ts` · `lettrageGrandLivre.test.ts` | gardes P129/P151 recalées sur la nouvelle structure |

## Mesures

- compte `4111` de la démonstration : ouverture `0 D`, totaux `4 mouvements`,
  solde final `1 350 000 D` (inchangé par rapport à l'écran) ;
- `RELEVE` de test (premier mouvement à `1 200 000` sans débit ni crédit) :
  ouverture **`1 200 000 D`**, totaux débit `400 000`, crédit `250 000`,
  solde final `1 350 000 D` ; `1 200 000 + 400 000 − 250 000 = 1 350 000` ;
- solde créditeur de fin → `C`, solde nul → `—` ;
- `1 mouvement` au singulier, `3 mouvements` au pluriel ;
- export vide : **1** ligne (l'en-tête), aucune occurrence d'« ouverture » ;
- sélection cochée : ni « Solde d'ouverture », ni « Totaux », en-tête à cinq
  colonnes sans solde.

## Gardes exécutées en échec

| Injection | Rouges |
|---|---|
| ouverture forcée à `0` **et** ligne de totaux supprimée | **6** |
| restauration | **9/9** (P161), **33/33** (P129 + P151) |

## Vérifications

`tsc --noEmit` 0 erreur · `vitest` **1666/1666** (151 fichiers) · `npm run verify`
vert (conflits, `tsc`, trois audits, tests, build 14,34 s / 2 620,23 kB, gzip
743,73) · `audit:dead` **969 exports, 825 vivants, 105 de test seul, 0 inutile,
0 mort** · `audit:aria` **0** · `audit:tables` **0**.

## Reste

- l'ouverture se **déduit** du premier mouvement affiché : si un filtre par date
  commence au milieu d'un exercice, l'ouverture est celle de la veille du premier
  mouvement **de la fenêtre**, pas celle de l'exercice ;
- les totaux portent sur les lignes affichées, sans distinguer validées et
  brouillons (le grand livre n'en montre déjà que des validées) ;
- l'export reste du CSV à `;` : ni format `xlsx`, ni en-tête de dossier (société,
  exercice, devise) dans le fichier ;
- le lettrage partiel s'écrit `B (60000/100000)` : la part est en clair mais le
  montant de la ligne n'est pas rappelé dans la colonne de lettrage.
