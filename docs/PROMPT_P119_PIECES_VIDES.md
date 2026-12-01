# P119 — Un dossier de pièces dit lequel est vide, et pourquoi

Quatrième lot de l'item 14 du registre, sur l'écran `Documents`.

## Le défaut, mesuré

Une seule phrase servait **cinq** situations :

```tsx
{filtered.length === 0 ? (
  <EmptyState
    icon={aClasser ? <CheckCircle2 /> : <Layers />}
    title={aClasser ? "Rien à classer 🎉" : "Aucune pièce dans ce dossier"}
    description={aClasser ? "Toutes les pièces sont classées." : "Téléversez ou sélectionnez un dossier."}
  />
) : …}
```

| Situation réelle | Phrase affichée | Juste ? |
|---|---|---|
| dossier client jamais alimenté | « Aucune pièce dans ce dossier — Téléversez… » | oui |
| exercice › mois › catégorie vide | « Aucune pièce dans ce dossier » | non : « ce dossier » ne nomme rien, et le reste du dossier en contient |
| recherche sans résultat | « Aucune pièce dans ce dossier — Téléversez… » | non, deux fois : il y a des pièces, et le geste n'est pas le bon |
| vue « À classer » vide, tout classé | « Rien à classer 🎉 » | oui — seule félicitation vraie |
| vue « À classer » + recherche | « Rien à classer 🎉 » | non : les pièces existent, la recherche les cache |

C'est le défaut corrigé en P105, P111 et P118, resté ici — avec une variante :
la sélection d'un dossier (P103, `?exercice=&mois=&dossier=`) n'était **jamais
nommée** dans la phrase.

## Les décisions

1. **Une raison, quatre cas ordonnés** (`raisonVideDocuments`) : la recherche
   d'abord (geste le plus récent), puis « à classer », puis le dossier ouvert,
   puis le dossier client entier. Chaque cas nomme la cause, donne le compte, et
   rend **un** geste.
2. **Le geste suit la cause** : `televerser` → « Téléverser » ;
   `effacer_recherche` → « Effacer la recherche » ; `vider_selection` → « Revenir
   au dossier entier » (remet `sel` à vide et sort de « À classer »).
3. **Le dossier ouvert est nommé** : « Aucune pièce dans « Exercice 2026 › Mars ›
   Achats » » — le libellé est composé une fois (`libelleSelection`) à partir de
   l'état d'URL, et le reste du dossier est compté (« 12 pièce(s) existent dans le
   dossier client, classées ailleurs »).
4. **La félicitation reste, mais elle mérite ses mots** : « Rien à classer 🎉 »
   dit combien de pièces sont classées, et ce qu'une pièce non classée empêche
   (« ni imputée ni rapprochée »).
5. **L'écran sans dossier passe aussi par une raison**
   (`raisonSansDossierDocumente`) : la phrase dit où choisir.

## Le périmètre

| Fichier | Geste |
|---|---|
| `src/lib/videDocuments.ts` | **nouveau**, pur : `raisonVideDocuments`, `raisonSansDossierDocumente` |
| `src/pages/Documents.tsx` | `libelleSelection` composé, vide piloté par la raison, trois gestes, écran sans dossier nommé |
| `src/lib/__tests__/videDocuments.test.ts` | **nouveau**, 16 tests |

## Les critères d'acceptation

- [x] Recherche `« EDF »` → titre citant la recherche, « 12 pièce(s) dans ce
      dossier », geste `effacer_recherche`, **pas** « Téléversez ».
- [x] En vue « À classer », la même recherche compte les pièces **à classer**
      (3) et non le dossier entier.
- [x] « Rien à classer 🎉 » ne s'affiche que pour la vue « À classer » sans pièce
      non classée, et sa description dit ce que le classement empêche.
- [x] Un dossier ouvert vide → « Aucune pièce dans « Exercice 2026 › Mars ›
      Achats » » + le compte hors sélection + geste `vider_selection`.
- [x] La recherche passe **avant** la sélection (geste le plus récent).
- [x] Dossier client vide → « Téléversez vos premières pièces… » + geste
      `televerser` ; des pièces affichées → `null`.
- [x] Démo : le dossier de démonstration a des pièces, dont des `non_classe`, et
      n'a **aucune** pièce en 2019 (`Exercice 2019` → dossier nommé).
- [x] L'écran garde : `raisonVideDocuments({…})` avec `total`, `filtrees`,
      `nonClasse`, `libelleSelection` ; les trois branches de geste ;
      `raisonSansDossierDocumente()` ; plus d'ancienne phrase.
- [x] Garde vérifiée **en échec** : l'ancien ternaire rétabli → 1 test tombe ;
      restauré → 16/16.
- [x] Les trois types du module (`ContexteVideDocuments`, `GesteVideDocuments`,
      `RaisonVideDocuments`) sont **internes** : le compte des exports de test
      seul reste à **105**, plafond non relevé.
- [x] Cycle complet vert : `tsc` 0, `vitest` **1204/1204** (116 fichiers), build
      15,04 s / 2 565,91 kB, `check:conflicts` propre, `audit:dead` **0 mort,
      0 interne** (887 exports, 105 de test seul), `audit:aria` **0**
      (236 contrôles, 288 boutons).

## Ce que ce lot ne fait pas

- La recherche reste une frappe (pas `?q=`) : limite assumée depuis P104.
- Item 14 encore ouvert : `Portal` (8), `AdminPages` (2), `AIAssistant` (1),
  `StatementsWorkshop` (1), `ConformityWorkshop` (2).
