# P66 — Une liasse déposée doit pouvoir dire qu'elle n'a pas bougé

> Prompt archivé avant exécution, 28/11/2026. Lot P66.

## Le constat

La P65 a donné au produit un geste de clôture d'exercice, et sa limite est
écrite noir sur blanc : **rien ne scelle la liasse**. Une fois l'exercice clos,
les états se recalculent à chaque affichage, à partir des balances importées et
des écritures ; personne ne peut dire si la liasse d'aujourd'hui est celle
d'hier. Le produit sait pourtant le faire pour son journal d'audit (chaîné,
P2) — pas pour son livrable le plus opposable.

En local, un scellement n'est **pas une preuve** : c'est un **contrôle**. Le
dire fait partie du lot.

## La décision

Une **empreinte** des chiffres de la liasse, une comparaison, et un geste tracé.

1. **Empreinte canonique** — `empreinteFigures(figures)` trie les lignes par
   code, normalise les montants au centime, et hache (SHA-256, la même
   implémentation que la chaîne d'audit) : deux liasses identiques ont la même
   empreinte, quel que soit l'ordre d'affichage.
2. **Comparaison nommée** — `verifierScellement(scellement, figures)` rend
   `absent` / `intact` / `modifie`, et pour `modifie` la **liste des postes qui
   ont bougé** : « Total actif 27 960 921 → 28 100 000 ». Pas un booléen : une
   explication.
3. **Re-scellement motivé** — sceller une liasse inchangée est idempotent (on ne
   crée pas un second scellement). Sceller une liasse **modifiée** exige un
   **motif** et laisse une trace d'audit avec l'ancienne et la nouvelle
   empreinte : un livrable change, mais pas en silence.
4. **Ce que le scellement ne fait pas** — il n'horodate pas chez un tiers et ne
   signe pas cryptographiquement. L'écran l'écrit : c'est un **contrôle de
   cohérence**, la preuve réelle demande un ancrage serveur.

## Le livré

- `src/lib/scellementLiasse.ts` : `FigureLiasse`, `empreinteFigures`,
  `figuresDeLiasse`, `verifierScellement`, types de verdict.
- `src/lib/types.ts` : `LiasseSeal` (société, exercice, empreinte, figures
  scellées, date, auteur, motif).
- `src/lib/store.ts` (DB_VERSION 8, collection), `src/lib/seed.ts`.
- `src/lib/actions.ts` : `sealLiasse` (refus sans motif sur liasse modifiée).
- `src/pages/Liasse.tsx` : carte « Scellement » (état, empreinte courte, date,
  écarts, boutons Sceller / Re-sceller).
- `src/lib/__tests__/scellementLiasse.test.ts` (~10 tests).

## Les mesures

- mêmes figures dans un **ordre inversé** → **même** empreinte (`64` caractères
  hexadécimaux) ; un montant modifié → empreinte **différente** ; 10,004 et 10
  donnent la même empreinte (arrondi au centime).
- `figuresDeLiasse` : **9** figures avec liquidation (bilan 2, résultat 3, fiscal
  4), **5** sans liquidation.
- verdict : `absent` sans scellement · `intact` à l'identique · `modifie` avec
  `["bilan.actifTotal", "fiscal.impotDu"]` et les libellés « Total actif
  27 960 921 → 28 100 000 », « Impôt sur les sociétés dû 201 900 → — ».
- sceller la démo → `ok`, **1** scellement, audit `SEAL_LIASSE`
  « … scellée — empreinte 1b43f5011066 sur 4 figure(s) ».
- re-sceller à l'identique (ordre inversé) → `intact`, **1** scellement,
  **aucune** trace supplémentaire.
- re-sceller modifié **sans motif** → refus nommant l'écart, empreinte du
  scellement **inchangée** ; motif de 3 caractères → refus aussi.
- re-sceller **avec motif** → empreinte remplacée, motif conservé, audit
  `RESEAL_LIASSE` portant **l'ancienne ET la nouvelle** empreinte et l'écart.
- deux exercices → **2** scellements (un par société × exercice).
- dossier de démonstration : `liasseSeals` **vide** au départ.

## Les vérifications

- `npx tsc --noEmit` : **0 erreur**.
- `npx vitest run` : **711/711** (68 fichiers, 16 nouveaux ; les 695 antérieurs
  passent, un seul test ajusté : `fiscalCheckDecisions` figeait `DB_VERSION === 7`
  et devient `>= 7`, la version ne faisant que croître).
- `npx vite build` : **13,99 s**.
- `npm run check:conflicts` : propre.
- Dossier de démonstration inchangé : TVA 2 473 332, IS dû 201 900, crédit
  318 100, actif = passif 27 960 921.
- `DB_VERSION` **8** ; `liasseSeals` ajouté à `COLLECTION_KEYS` (les états
  antérieurs reçoivent une collection vide, jamais un scellement inventé).

## Critères d'acceptation

- deux listes de figures **de même contenu, dans un ordre différent** →
  empreinte **identique** ; un montant qui change → empreinte **différente** ;
- verdict `absent` sans scellement, `intact` à l'identique, `modifie` avec les
  postes nommés (`Total actif 27 960 921 → 28 100 000`) ;
- sceller la démo → `ok`, **1** scellement, audit `SEAL_LIASSE` avec empreinte ;
- re-sceller à l'identique → `intact`, **toujours 1** scellement, **aucune**
  nouvelle trace ;
- re-sceller une liasse modifiée **sans motif** → refus, écart nommé,
  scellement précédent **intact** ;
- re-sceller **avec motif** → remplace, motif conservé, audit avec l'ancienne
  **et** la nouvelle empreinte ;
- figures vides → refus (« rien à sceller ») ;
- dossier de démonstration : `liasseSeals` vide au départ, chiffres inchangés
  (TVA 2 473 332, IS dû 201 900, actif = passif 27 960 921).

## Ce qui reste ouvert

- **Ce n'est pas une preuve.** Sans ancrage serveur ni signature, l'empreinte est
  recalculable par qui édite le stockage : on **détecte** l'écart, on ne
  l'empêche pas. L'écran le dit, et l'ancrage externe reste le point
  d'infrastructure n° 4.
- Le scellement porte sur les **figures** (bilan, résultat, liquidation), pas sur
  le fichier `.xlsx` produit : deux classeurs différents peuvent partager une
  empreinte si les chiffres sont les mêmes — c'est voulu, mais à dire.
- Aucun **horodatage externe** (RFC 3161, dépôt OTR) n'est posé, et le scellement
  n'est pas rattaché à la clôture d'exercice (P65) : les deux gestes restent
  séparés, à dessein.
