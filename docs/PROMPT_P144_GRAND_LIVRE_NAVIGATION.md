# P144 — Le grand livre se parcourt, et ses lignes ouvrent leur écriture

> Reste du point 13 : « grand livre mono-compte et tableaux de liasse gardent la
> navigation native ». Le journal (P96), la balance (P124), les tiers (P125), le
> plan comptable (P126) se parcourent aux flèches et s'ouvrent avec Entrée. Le
> grand livre, non.

## Le défaut, mesuré

Dans `LedgerView` :

| Constat (relevé dans le bloc, pas supposé) | Conséquence |
|---|---|
| `aria-label` absent de la `<table>` | la table n'a pas de nom accessible |
| `tabIndex` absent des lignes | **aucune** ligne n'est atteignable au clavier |
| `gesteTableau` / `prochainIndex` absents | ni flèches, ni Début/Fin, ni Entrée |
| `MouvementGrandLivre` ne porte que l'`id` de la **ligne** | rien ne mène du mouvement à l'**écriture** qui le contient — le geste suivant d'un audit |

Sur un compte à 200 mouvements (le cas courant d'un 411), l'auditeur devait
remonter à l'écriture en la cherchant par son numéro dans un autre onglet.

## La règle

> **Un tableau qui se lit se parcourt — et une ligne de grand livre sait de quelle
> écriture elle vient.**

Ce qui ne change pas : **l'ordre**. La P128 a décidé qu'un grand livre suit le
journal, parce que trier par montant ferait mentir son solde courant. Ce lot ne
rouvre pas cette décision : il n'ajoute **aucune** colonne triable, et une garde
le vérifie.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/grandLivreOrdre.ts` | `MouvementGrandLivre.entryId` (l'écriture qui porte la ligne) |
| `src/pages/Accounting.tsx` | `LedgerView` : `aria-label` qui dit comment parcourir, une seule ligne tabulable, flèches/Début/Fin, Entrée ouvre l'écriture par l'éditeur du journal (`setEditing`/`setEditorOpen`), `onOuvrirEcriture` câblé depuis `Accounting()` |
| `src/lib/__tests__/grandLivreNavigation.test.ts` | 11 tests |

## Mesures

- `entryId` : `401` → `["e1", "e2"]`, `512` → `["e3"]` ; deux lignes d'une même
  écriture partagent `entryId` et **pas** `id` ; sur la démonstration, **tous**
  les mouvements de **tous** les comptes mouvementés pointent vers une écriture
  existante (test balayant le dossier) ;
- ordre intact : dates croissantes, soldes `[-100 000, -60 000]`, solde final
  `-60 000` ;
- clavier : `ArrowDown` borné, `Home`/`End` aux extrémités ; `Enter` sur la ligne
  → `ouvrir`, `Enter` depuis un contrôle de la ligne → `laisser` ; **`PageUp`,
  `PageDown` et `Tab` ne sont pas détournés** (le défilement reste au navigateur) ;
- écran : gardes de source (nom accessible, `tabIndex` unique, focus suivi,
  Entrée par `entryId`, câblage vers `setEditing`), et **absence** de `SortableTh`
  ou `toggleSort` dans le bloc du grand livre.

## Gardes exécutées en échec

| Injection | Résultat |
|---|---|
| `entryId` retiré du type et de la construction des mouvements | **3 rouges** |
| `aria-label` et `tabIndex`/`onKeyDown` retirés des lignes | **2 rouges** |
| restauration | **11/11** |

## Vérifications

`tsc --noEmit` 0 erreur · `vitest` **1513/1513** (139 fichiers) · build 12,45 s /
2 598,77 kB · `check:conflicts` propre · `audit:dead` **948 exports, 0 mort,
0 interne, 105 de test seul** · `audit:aria` **0** (245 contrôles, 300 boutons).

## Reste

- le grand livre n'a toujours **pas de sélection** (dernier tableau dans ce cas) ;
- les **tableaux de la liasse** gardent leur navigation native (le second membre
  de la promesse) ;
- Entrée ouvre l'**éditeur** d'écriture, pas la visionneuse de pièces jointes ;
- la ligne ouverte ne se distingue pas visuellement d'une autre après le retour
  de l'éditeur (pas de surlignage mémorisé).
