# P104 — Les filtres aussi ont une adresse

## Constat
Le registre (point 13) l'avait écrit deux fois : après la P103, il restait
« les **filtres des autres écrans** (journal, obligations) restent **hors
URL** ». Le même manque, aux deux endroits où un filtre décide de ce qu'on voit :

- `src/pages/Accounting.tsx`, onglet Écritures : `const [filter, setFilter] =
  useState("all")` — le statut choisi est perdu au rechargement, impossible à
  envoyer à un collègue, et le bouton Retour l'ignore ;
- `src/pages/Obligations.tsx` : `filterCat` et `filterStatus`, tous deux
  `useState("all")` — mêmes conséquences, en double.

La P103 a pourtant donné une adresse au dossier de pièces
(`?exercice=&mois=&dossier=`) : dans le même produit, un dossier se partage,
un filtre non. Et la mécanique existe déjà — il ne manquait que la valeur
simple, sans les trois niveaux du dossier.

## Décisions
1. **Un filtre est une valeur, pas un dossier** : `lireValeur(recherche, cle,
   valides, defaut)` et `ecrireValeur(...)`, purs, dans `filtresUrl.ts` — à côté
   de `lireDossier`/`ecrireDossier`, jamais une seconde mécanique d'URL (garde
   de la P82).
2. **Le défaut ne s'écrit pas** : revenir sur « Toutes » (ou « tous » côté
   obligations) **retire** le paramètre ; l'URL redevient propre au lieu de
   porter `?statut=all`. Règle déjà tenue par l'onglet (P77) et le dossier
   (P103).
3. **Une valeur inconnue retombe sur le défaut** : un vieux lien `?statut=brouillon`
   ou `?etat=archivé` affiche la liste complète — jamais une liste vide muette.
   La validation se fait contre la liste **réelle** : les cinq statuts du
   journal, les catégories réellement présentes dans le portefeuille, le
   vocabulaire de `STATUS_META`.
4. **Les autres paramètres survivent** : écrire un filtre ne détruit ni
   `?onglet=`, ni `?dossier=`, ni `?q=`.
5. **Un filtre remplace, un dossier pousse** : changer de statut n'est pas une
   navigation — remplacer l'entrée d'historique évite un Retour par valeur de
   filtre. `useFiltreUrl` passe donc `{ replace: true }`, `useDossierUrl` non
   (P103). La différence est écrite à côté des deux hooks.

## Périmètre
- `src/lib/filtresUrl.ts` : `lireValeur`, `ecrireValeur` (purs).
- `src/lib/useOngletUrl.ts` : `useFiltreUrl(cle, valides, defaut)`
  (`{ replace: true }`, stabilité mesurée sur le **contenu** de la liste).
- `src/pages/Accounting.tsx` : `FILTRES_JOURNAL` nommée une fois
  (source des valeurs valides **et** des boutons), `useFiltreUrl("statut", …)`.
- `src/pages/Obligations.tsx` : `?categorie=` et `?etat=`, valeurs valides
  dérivées des données (`["all", ...categories]`), bloc filtres déplacé avant
  les statistiques qui en dépendent.
- `src/lib/__tests__/filtresUrl.test.ts` (11 tests).

Hors périmètre : les filtres de l'écran Demandes et des autres écrans (même
mécanique, lot séparé) · la recherche `q` (frappe, pas navigation) · le
sous-niveau d'onglets (un clic de trop, point distinct du registre).

## Critères d'acceptation
1. `?statut=draft` ouvre le journal sur les brouillons au chargement ;
   `?categorie=tva&etat=en_retard` ouvre les obligations déjà filtrées.
2. Une valeur inconnue (`?statut=brouillon`, `?etat=archivé`) retombe sur « tous ».
3. Revenir au défaut retire le paramètre : `?statut=draft` → `""`.
4. Les autres paramètres de l'URL sont conservés.
5. Changer de filtre **remplace** l'entrée d'historique ; ouvrir un dossier
   en **pousse** toujours une.
6. Cycle complet vert, `audit:aria` 0 anomalie.
