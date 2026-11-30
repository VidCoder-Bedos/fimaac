# P92 — Un mois sans quantième n'est pas une date illisible

> Prompt archivé avant exécution. Lot livré sur la base de la P91 (PR #106).

## Le constat

La P86 a appris à `date.ts` à lire un mois **en lettres** — mais seulement en
français, et seulement avec un jour. Deux formes réelles restent dehors, et le
registre les nomme : « Reste : mois anglais (vocabulaire tenu au français) et
dates sans jour ».

1. **Le mois anglais.** Un export de factures d'un fournisseur anglophone, un
   classeur Excel en locale `en-GB`, une pièce « Date: 15 March 2026 » : rien
   n'est lu. Mesuré : `parseDate("15 March 2026")` → `null`, `parseDate("March
   15, 2026")` → `null`, et la ligne d'écriture est **refusée** (« Date illisible
   — refusée, jamais devinée »).
2. **Le mois sans quantième.** `parseDate("mars 2026")` → `null`, et c'est la
   bonne réponse — on n'invente pas le 1er. Mais **le message est faux** : le
   fichier dit « Date illisible « mars 2026 » », alors que la période est
   parfaitement lisible et qu'il ne manque qu'un jour. Même chose à l'OCR : un
   document qui porte « Date : mars 2026 » sort avec le champ date `missing`
   (« champ absent »), comme si le document ne portait aucune date.

Un refus juste avec un motif faux est un refus qui n'aide pas : l'utilisateur
relit son fichier, y voit une date, et n'a aucun moyen de savoir ce qui manque.

## La décision

> **Ce qui est lisible se dit. Ce qui manque se nomme. Ce qui n'existe pas se
> refuse.**

1. **Les mois anglais se lisent**, dans `date.ts` (la table reste une, dans le
   module de lecture unique) :
   - noms pleins (`March`, `September`…) et abréviations **non ambiguës**
     (`jan`, `feb`, `mar`, `apr`, `may`, `jun`, `jul`, `aug`, `sep`, `oct`,
     `nov`, `dec`) ;
   - les deux ordres : jour puis mois (`15 March 2026`, `15-Mar-2026`) et mois
     puis jour (`March 15, 2026`, `Mar 15 2026`).
2. **`mar` cesse d'être refusé.** La P86 l'écartait au motif qu'il pouvait dire
   « mardi ». Dans une **date**, un jour de semaine ne se tient pas entre le
   quantième et l'année : `mar` y est mars, et rien d'autre. `jui` et `ju`
   restent refusés (juin et juillet s'abrègent tous deux ainsi en français).
3. **Un mois sans quantième reste refusé comme date**, mais il est désormais
   **lu comme période** : `parsePeriode` rend `{ year, month }` pour
   `mars 2026`, `March 2026`, `03/2026`, `2026-03`. Les appelants s'en servent
   pour dire ce qui manque :
   - import d'écritures : « Date « mars 2026 » : le mois est lisible, mais il
     n'y a pas de quantième — une écriture se date d'un jour précis. »
   - OCR : le champ date passe en `unreadable` avec ce motif, au lieu de
     `missing` (« champ absent »).
4. **Rien n'est deviné** : aucune période n'est convertie en 1er du mois, ici ou
   chez l'appelant.

## Périmètre

- `src/lib/date.ts` (table anglaise, forme mois-jour, `parsePeriode`).
- `src/lib/entryImport.ts` (motif du refus).
- `src/lib/ocr.ts` (motif de période repérée sans jour).
- Tests : `dateLettres.test.ts` (deux attentes changent volontairement),
  `datePeriode.test.ts` (nouveau).

## Hors périmètre

- Trimestres (`T1 2026`) : une période TVA n'est pas une date, et `resolveTvaPeriode`
  la traite déjà.
- Autres langues (espagnol, portugais) : aucun dossier du produit n'en produit.
- Aucun changement de calcul : `parseDate` rend toujours `null` sur un mois sans
  jour.

## Critères d'acceptation

1. `parseDate("15 March 2026")` = `parseDate("March 15, 2026")` =
   `parseDate("Mar 15 2026")` = `parseDate("15 mar 2026")` = `2026-03-15`.
2. `parseDate("15 jui 2026")` reste `null` ; `parseDate("mars 2026")` reste
   `null`.
3. `parsePeriode("mars 2026")` = `{ year: 2026, month: 3 }` ;
   `parsePeriode("03/2026")`, `parsePeriode("2026-03")`,
   `parsePeriode("March 2026")` aussi ; `parsePeriode("13/2026")`,
   `parsePeriode("mars")`, `parsePeriode("bientôt")` → `null`.
4. Une ligne d'import datée « mars 2026 » est refusée avec le motif du
   **quantième**, plus avec « illisible » ; une date vraiment illisible garde
   « illisible ».
5. Un document « Date : mars 2026 » ne déclare plus le champ date `missing` : il
   est `unreadable`, motif « quantième ».
6. Une seule table de mois dans le code de lecture (le test de la P86 tient).
7. `tsc`, `vitest`, `vite build`, `check:conflicts`, `audit:dead` (0 mort,
   0 interne) et `audit:aria` (0 anomalie) passent.
