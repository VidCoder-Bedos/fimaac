# P122 — Les trois derniers vides, et l'item 14 se referme

Ce lot ferme l'item 14 du registre (« parcours d'amorçage / écrans vides »), dont
la ligne disait encore : « Reste : étendre le branchement aux écrans encore
muets ».

## Les défauts, mesurés

```
Plateforme › Cabinets        : title="Aucun cabinet"        (une phrase, deux causes)
Plateforme › Cabinet (détail): title="Aucune entreprise"    (portefeuille, rien d'autre)
Assistant IA                 : title="Aucune entreprise"    (rien d'autre)
```

1. **« Aucun cabinet »** servait deux situations — aucun cabinet inscrit, et une
   recherche `q` qui ne trouve rien. C'est le défaut de P105/P111/P118, encore une
   fois, sur le dernier écran de liste de la plateforme.
2. **« Aucune entreprise »** sur le portefeuille d'un cabinet ne disait pas **qui**
   le remplit : un administrateur de plateforme pouvait chercher un bouton de
   création qui n'existe pas là — le dossier se crée dans l'espace du cabinet.
3. **« Aucune entreprise »** sur l'assistant ne disait pas que l'assistant répond
   **sur un dossier** : ses chiffres viennent des écritures de ce dossier.

## Les décisions

1. **Deux causes, deux phrases** (`raisonListeCabinets`) : « Aucun cabinet
   inscrit » (l'inscription crée l'espace) ou « Aucun cabinet ne correspond à
   « zzz » » avec le total hors recherche et le bouton « Effacer la recherche ».
   Une recherche d'espaces ne cite jamais une chaîne vide.
2. **Le portefeuille dit qui le remplit** (`raisonPortefeuilleCabinet`) : « Un
   dossier client se crée depuis l'espace du cabinet, pas depuis la plateforme » —
   et ce qu'on y verra ensuite (l'accès portail de chaque entreprise).
3. **L'assistant dit sur quoi il répond** (`raisonAssistantSansDossier`) : un
   dossier précis, ses écritures, ses échéances, ses anomalies — et il rappelle sa
   règle propre : une question générale sera **signalée comme non vérifiée plutôt
   qu'inventée**.

## Le périmètre

| Fichier | Geste |
|---|---|
| `src/lib/videEspaces.ts` | **nouveau**, pur : `raisonListeCabinets`, `raisonPortefeuilleCabinet`, `raisonAssistantSansDossier` |
| `src/pages/AdminPages.tsx` | liste des cabinets pilotée (geste d'effacement), portefeuille nommé |
| `src/pages/AIAssistant.tsx` | garde d'entreprise nommée |
| `src/lib/__tests__/videEspaces.test.ts` | **nouveau**, 11 tests |

## Les critères d'acceptation

- [x] Recherche sans résultat → titre citant « zzz », total des cabinets inscrits,
      `reinitialiser: true` ; aucun cabinet inscrit → pas de recherche dans la
      phrase ; recherche d'espaces → « Aucun cabinet affiché » ; des résultats →
      `null`.
- [x] Portefeuille vide → « Aucune entreprise dans ce cabinet » + « depuis
      l'espace du cabinet, pas depuis la plateforme ».
- [x] Assistant sans dossier → cause (en-tête), origine des chiffres (écritures du
      dossier) et règle de non-invention.
- [x] Démo : des cabinets existent (donc le cas de la recherche est le courant) et
      chaque cabinet de démonstration a un portefeuille non vide.
- [x] Les écrans passent par ces fonctions : `raisonListeCabinets(cabinets.length,
      list.length, q)`, `raisonPortefeuilleCabinet()`,
      `raisonAssistantSansDossier()`, `setQ("")`, plus aucun des trois titres
      fixes.
- [x] Garde vérifiée **en échec** : les trois titres fixes rétablis → **3 tests**
      tombent ; restauré → 11/11.
- [x] Cycle complet vert : `tsc` 0, `vitest` **1246/1246** (119 fichiers), build
      12,62 s / 2 571,87 kB, `check:conflicts` propre, `audit:dead` **0 mort,
      0 interne** (898 exports, 105 de test seul), `audit:aria` **0**
      (236 contrôles, 291 boutons).
- [x] **Item 14 refermé dans `RESTE_A_FAIRE.md`** : la ligne ne dit plus « reste :
  étendre le branchement aux écrans encore muets » — elle liste ce qui a été fait
  (P111, P116–P122) et ce qui reste d'une autre nature (le branchement aux écrans
  qui n'ont pas d'état vide à nommer, cas non rencontré).

## Ce que ce lot ne fait pas

- Aucun écran n'est « branché » sur `emptyStates.ts` par ce lot : il branche des
  **phrases** (`src/lib/vide*.ts`), pas le parcours d'amorçage (P24), qui est un
  autre mécanisme et reste en place pour les écrans vides de première utilisation.
- La prochaine promesse ouverte n'est plus l'item 14 : ce sont la sélection dans
  les autres tableaux, l'i18n des libellés et les country packs.
