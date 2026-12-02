# P128 — Le grand livre se lit dans l'ordre du journal, et il porte son solde

> Referme deux dettes d'un coup : la promesse « pas de tri dans le grand livre »
> (assumée en P114) et le fait qu'un grand livre n'avait… ni ordre de grand livre,
> ni solde courant.

## Le défaut, mesuré

`ledgerForAccount` recopiait les lignes du compte **dans l'ordre où l'écran lui
donnait les écritures**, c'est-à-dire du plus récent au plus ancien. Un grand
livre se lisait donc à l'envers :

- la première ligne était la dernière opération, et **rien ne le disait** ;
- ni date, ni numéro d'écriture en colonne — le numéro était collé au libellé
  (`"Libellé — 12"`), à la main ;
- surtout : aucun **solde courant**. Un grand livre sans solde après chaque
  mouvement n'est qu'une liste de lignes, pas un grand livre.

## Les règles

1. **Chronologique** : date croissante, puis numéro d'écriture (comparaison
   numérique : l'écriture 9 avant l'écriture 12).
2. **Stable** : à date et numéro égaux, l'ordre reçu est conservé.
3. **Solde courant** : chaque ligne porte le solde du compte *après* elle, signé
   à la manière comptable (positif = débiteur), affiché « … D » ou « … C ».
4. **L'ordre n'est pas un réglage.** Trier un grand livre par montant ferait
   mentir son solde courant : c'est pourquoi la dette « pas de tri » est refermée
   en règle, pas en fonctionnalité.

## Livré

- `src/lib/grandLivreOrdre.ts` (nouveau, pur) — `mouvementsDuCompte`,
  `soldeGrandLivre`, `sensSolde` ; type `MouvementGrandLivre` **interne**.
- `src/lib/accounting.ts` — `ledgerForAccount` **retiré** (remplacé).
- `src/pages/Accounting.tsx` — `LedgerView` : colonnes Date, N°, Libellé, Débit,
  Crédit, **Solde** ; ligne de totaux portant le solde final et son sens ;
  sous-titre « ordre du journal, solde courant ».
- `src/lib/__tests__/grandLivreOrdre.test.ts` — 13 tests ; `grandLivreAdresse.test.ts`
  migré sur `mouvementsDuCompte` (P114 reste vrai).

## Mesures

- Écritures reçues `3 (31/03) · 2 (28/02) · 1 (15/01)` → mouvements
  `["l1","l2","l3"]` — **la plus ancienne d'abord**, malgré l'ordre de l'écran.
- Un brouillon n'est pas un mouvement ; un autre compte ne se mélange pas.
- Deux écritures le même jour : numéro 9 avant numéro 12.
- Soldes courants d'un compte débité 1 000 000 puis crédité 500 000 puis 400 000 :
  `[1 000 000, 500 000, 100 000]` ; solde final `100 000 D` ; compte créditeur → négatif.
- Garde vérifiée **en échec** : tri inversé, solde cumulé remplacé par le dernier
  mouvement, colonne Solde retirée → **5 tests** tombent ; restauré → 13/13.

## Cycle

`tsc` 0 · `vitest` **1318/1318** (124 fichiers, 13 nouveaux) · build 13,71 s /
2 579,36 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne**
(909 exports, 105 de test seul) · `audit:aria` **0** (239 contrôles, 293 boutons).

## Reste

- Pas d'**export** du grand livre (la balance en a un depuis P123) : le suivant
  naturel, si on veut le sortir du produit.
- Pas de lien inverse grand livre → balance (assumé P115).
