# P65 — Clore un exercice, ce n'est pas clore douze périodes

> Prompt archivé avant exécution, 28/11/2026. Lot P65.

## Le constat

La P64 a rendu les **périodes** étanches. Mais `FiscalYear.status` — l'exercice
lui-même — n'est **jamais** mis à `closed` par le produit : aucune action ne le
fait, aucun écran ne le propose. Conséquence : un exercice ne se clôt pas, il
s'éteint à la fin de son calendrier. Et comme `resolveAccountingDate` sait
refuser une date d'exercice clos (P9), le produit possède un état qu'il ne sait
pas atteindre.

Douze périodes closes ne valent pas un exercice clos, pour une raison simple :
un exercice ne se clôt pas sur des brouillons, ni sur des périodes encore
ouvertes, ni sans que la liasse soit rapprochée de quelque chose. C'est un
**geste de dossier**, pas un rangement de mois.

## La décision

Un contrôle pur, un geste tracé, jamais une bascule de masse.

`controlerClotureExercice({ exercice, periodes, entries, declarations })` rend
`{ ok, blocages[], avertissements[], periodesOuvertes[], brouillons[], ecritures, declarations }`.

**Blocages** (l'exercice ne se ferme pas) :

1. **périodes encore ouvertes** — listées, avec leur nombre : on ne clôt pas un
   exercice dont on peut encore bouger les mois ;
2. **écritures non validées** dans les bornes — listées par numéro : une
   clôture qui gèlerait des brouillons rendrait la P64 contradictoire ;
3. **aucune période définie** pour l'exercice — on ne prouve pas ce qui n'existe
   pas ; le message dit quoi créer.

**Avertissements** (la clôture passe, mais l'utilisateur sait) :

- **aucune déclaration IS** pour l'exercice : la liasse ne sera rapprochée
  d'aucune déclaration (régime exonéré, exercice de préparation…) ;
- **exercice sans écriture** : clôture possible, liasse vide — c'est un choix de
  dossier, pas un oubli du produit.

**Geste** : `closeFiscalYear(fyId)` / `reopenFiscalYear(fyId)` rendent
`{ ok, error, avertissements }`, écrivent **une** trace d'audit
(`CLOSE_FISCAL_YEAR` / `REOPEN_FISCAL_YEAR`) avec les compteurs, et **ne
touchent pas aux périodes** : les rouvrir est un autre geste, période par
période. Rouvrir un exercice ne déverrouille donc pas douze mois d'un coup.

L'écran « Clôture » porte la section, avec les blocages affichés en clair (pas
seulement au clic) et l'état de chaque exercice.

## Le livré

- `src/lib/clotureExercice.ts` : le contrôle pur.
- `src/lib/actions.ts` : `closeFiscalYear`, `reopenFiscalYear`.
- `src/pages/Accounting.tsx` : section « Clôture de l'exercice ».
- `src/lib/__tests__/clotureExercice.test.ts` (~9 tests).
- Doc, journal, `RESTE_A_FAIRE.md`.

## Les mesures

- démo (12 périodes ouvertes) → `ok: false`, `periodesOuvertes` **12**,
  « 12 période(s) encore ouverte(s) : janvier 2026, février 2026, … et 8
  autre(s) ».
- 12 périodes closes + **1 brouillon** `OD-9999` → refus, `brouillons`
  `["OD-9999 (draft)"]`, « 1 écriture(s) non validée(s) … ».
- aucune période → « Aucune période n'est définie pour 2026 ».
- périodes closes, aucune écriture, aucune déclaration → `ok: true`, **deux**
  avertissements (« Aucune déclaration IS… », « la liasse … sera vide »).
- clôture réelle → `status: "closed"`, audit `CLOSE_FISCAL_YEAR` « Exercice 2026
  clos — 102 écriture(s) validée(s), 0 période(s) ouverte(s), 0 déclaration(s)
  IS ».
- exercice clos → `resolveAccountingDate("2026-07-15")` refuse (« clos ») ;
  `addEntry` rend **""**, **aucune** écriture créée, notification « Saisie
  refusée › … clos ».
- re-clôture → « L'exercice 2026 est déjà clos. »
- réouverture → audit `REOPEN_FISCAL_YEAR` « les périodes conservent leur
  statut » ; les **12** périodes restent closes ; après réouverture du seul
  juillet, la saisie de juillet redevient possible.
- réouverture d'un exercice ouvert → « n'est pas clos ».

## Les vérifications

- `npx tsc --noEmit` : **0 erreur**.
- `npx vitest run` : **695/695** (67 fichiers, 10 nouveaux ; les 685 antérieurs
  passent sans retouche).
- `npx vite build` : **12,57 s**.
- `npm run check:conflicts` : propre.
- Dossier de démonstration inchangé : les 12 périodes restent ouvertes, l'écran
  affiche le **blocage** au lieu d'un bouton muet ; TVA 2 473 332, IS dû
  201 900, crédit 318 100, actif = passif 27 960 921.

## Critères d'acceptation

- exercice 2026 de la démo (12 périodes ouvertes) → refus nommant les périodes ;
- périodes toutes closes mais **1 brouillon** → refus nommant la pièce ;
- périodes closes, aucun brouillon, aucune déclaration IS → **clôture réussie**,
  audit `CLOSE_FISCAL_YEAR`, `status: "closed"`, **et** un avertissement affiché ;
- exercice clos → `resolveAccountingDate` refuse **toute** date de l'exercice
  (« exercice … clos ») ; `addEntry` échoue ;
- re-clôturer → « déjà clos » ;
- `reopenFiscalYear` → `status: "open"`, audit, saisie possible **après
  réouverture des périodes concernées** (pas douze mois d'un coup) ;
- exercice sans période → blocage explicite ;
- dossier de démonstration inchangé (TVA 2 473 332, IS dû 201 900, actif =
  passif 27 960 921).

## Ce qui reste ouvert

- Le bouton est **désactivé** quand un blocage existe, et les blocages sont
  affichés en clair : on ne découvre pas la règle en cliquant. La liste montre
  les quatre premières périodes puis « et N autre(s) » — un écran dédié à la
  clôture d'exercice (rapprochement, liasse déposée, verrou d'archivage) reste à
  construire.
- La clôture d'exercice ne **gèle pas** les contrôles fiscaux ni la liasse : elle
  ferme la saisie (P9), pas la production d'états.
- Aucun **scellement** de la liasse (empreinte, date de dépôt) n'est posé à la
  clôture : c'est un chantier à part (stockage objet + horodatage).
