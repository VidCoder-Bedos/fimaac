# P96 — Le journal se sélectionne, puis se traite

## Constat
Le registre promet depuis le premier jour, point 12 : « **navigation clavier des
tableaux (tri, sélection de ligne)** ». Le tri a été livré (PR #45), l'activation
au clavier aussi (PR #109) — la **sélection**, jamais.

Mesure dans le journal (`EntriesView`, `src/pages/Accounting.tsx`) : chaque ligne
porte quatre boutons unitaires (détails, pièces, modifier, valider/rejeter) et
**aucune case à cocher**. Traiter les 20 pièces d'un import, c'est donc 20 clics
sur 20 boutons, avec un message par pièce. Le seul endroit du produit où une
sélection existe est l'écran de lettrage, et elle y sert au lettrage uniquement.

Le registre promet aussi (point 15) de pouvoir « valider l'écriture
sélectionnée » : il n'y a rien à sélectionner.

## Décisions
1. **Une case par ligne, une case pour la page.** La case d'en-tête est
   *indéterminée* quand une partie seulement des lignes affichées est cochée —
   c'est ce que dit l'état, pas une infobulle.
2. **Une barre de sélection qui nomme ce qu'elle traite** : nombre d'écritures,
   total débit, répartition par statut. Les actions (valider, rejeter) sont
   celles qui existent déjà ligne par ligne (`setEntryStatus`), donc les mêmes
   refus : période close, politique tiers, permissions.
3. **La sélection ne survit pas à ce qu'elle ne voit plus** : après une action,
   les écritures traitées sortent de la sélection ; une écriture filtrée hors de
   la vue n'est jamais traitée à l'aveugle — on agit sur l'intersection
   sélection ∩ lignes affichées, et le compte affiché est celui-là.
4. **Les refus se comptent et se nomment** : « 17 validées, 3 refusées — pièce
   n° X : … ». Un lot ne dit jamais « erreur » sans dire laquelle.
5. **Échap efface la sélection** (dans la continuité de la P94).

## Périmètre
- `src/lib/selection.ts` (nouveau, pur) : bascule, état de page, intersection
  avec les lignes visibles, résumé (nombre, débit, statuts), retrait après action.
- `src/pages/Accounting.tsx` : colonne de cases, barre de sélection, actions en
  lot sous `Can permission="accounting.validate"`, Échap.
- `src/lib/__tests__/selection.test.ts`.

Hors périmètre : sélection dans les autres tableaux (balance, tiers, grand
livre) · sélection persistante entre deux écrans · commande ⌘K sur la sélection
(elle suppose un état de sélection partagé, qui n'existe pas encore) ·
suppression en lot (aucune promesse, et c'est irréversible).

## Critères d'acceptation
1. Chaque ligne du journal porte une case nommée (« Sélectionner l'écriture
   2026-0001 ») et l'en-tête une case « Sélectionner les N écritures affichées »,
   indéterminée quand la sélection est partielle.
2. La barre n'apparaît qu'avec au moins une écriture et annonce son état
   (`aria-live="polite"`) : N écritures, total débit, brouillons/validées.
3. Valider en lot applique `setEntryStatus` aux seules écritures **affichées et
   sélectionnées**, compte les refus et les nomme ; les traitées quittent la
   sélection.
4. Échap efface la sélection.
5. Les actions de lot sont absentes pour un rôle sans `accounting.validate`.
6. Cycle complet vert, `audit:aria` 0 anomalie.
