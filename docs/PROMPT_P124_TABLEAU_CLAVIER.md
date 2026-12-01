# P124 — Un tableau se parcourt au clavier

Suite de la promesse d'accessibilité (item 12 du registre) : « navigation par
flèches dans les tableaux — seulement la palette ⌘K ».

## Le défaut, mesuré

Dans la balance, chaque ligne était cliquable et ouvrable **au double-clic**, et
portait un bouton « grand livre » (P115) — mais :

```
<tr> sans tabIndex        → aucune ligne n'est atteignable au clavier
double-clic = seule voie  → pas d'équivalent clavier pour « ouvrir la fiche »
```

Un utilisateur au clavier pouvait donc lire la balance et exporter sa sélection
(P123), mais pas **parcourir ses lignes** ni en ouvrir une.

## Les décisions

1. **Une seule ligne dans l'ordre de tabulation** (`tabIndex` 0 sur la ligne
   courante, `-1` ailleurs). Sans cela, soixante tabulations traversent la
   balance avant d'atteindre le bouton suivant — c'est le motif « roving
   tabindex », et il est écrit une fois (`prochainIndex`).
2. **Les flèches déplacent la ligne courante, bornées aux extrémités.** Un
   tableau n'est pas un carrousel : `ArrowDown` sur la dernière ligne ne revient
   pas à la première, et `Shift+Tab` n'est jamais intercepté.
3. **Sans focus, la première flèche entre par l'extrémité correspondante** :
   `ArrowDown` → première ligne, `ArrowUp` → dernière.
4. **`Home` / `End` vont aux extrémités**, `Entrée` ouvre la fiche du compte —
   exactement ce que faisait le double-clic, donc aucune fonction réservée à la
   souris.
5. **Le tableau dit son parcours** : `aria-label` sur la `table` (« parcourez les
   lignes avec les flèches, ouvrez avec Entrée »), et le `title` de chaque ligne
   le rappelle.

## Le périmètre

| Fichier | Geste |
|---|---|
| `src/lib/navigationTableau.ts` | **nouveau**, pur : `prochainIndex`, `estToucheTableau` |
| `src/pages/Accounting.tsx` | `BalanceView` : `tabIndex` mobile, `onKeyDown`, focus par refs, `Entrée` → fiche, `aria-label` du tableau |
| `src/lib/__tests__/navigationTableau.test.ts` | **nouveau**, 12 tests |

## Les critères d'acceptation

- [x] `prochainIndex(0, "ArrowDown", 5) === 1`, `(3, "ArrowUp", 5) === 2`.
- [x] Bornes : `(4, "ArrowDown", 5) === 4`, `(0, "ArrowUp", 5) === 0`.
- [x] `Home` → 0, `End` → `total - 1`.
- [x] Sans focus : `ArrowDown` → 0, `ArrowUp` → `total - 1`.
- [x] Tableau vide → `-1` (aucun focus) ; une seule ligne → les quatre touches y
      restent.
- [x] `estToucheTableau` : vrai pour les quatre, faux pour `Tab`, `Enter`, `a`,
      `PageDown`, espace (le reste appartient au navigateur).
- [x] L'écran garde : `tabIndex={index === Math.min(ligneFocus, ordered.length - 1) ? 0 : -1}`,
      `estToucheTableau(e.key)`, `prochainIndex(index, e.key, ordered.length)`,
      `lignesRef.current[suivant]?.focus()`, `Entrée` → `onOpen(ordered[index].code)`,
      et l'`aria-label` du tableau.
- [x] Garde vérifiée **en échec** : `tabIndex` retiré et appel détourné → 2 tests
      tombent ; restauré → 12/12.
- [x] Le type `ToucheTableau` est **interne** (exports de test seul : 105,
      plafond non relevé).
- [x] Cycle complet vert : `tsc` 0, `vitest` **1273/1273** (121 fichiers), build
      12,56 s / 2 575,53 kB, `check:conflicts` propre, `audit:dead` **0 mort,
      0 interne** (902 exports, 105 de test seul), `audit:aria` **0**
      (238 contrôles, 293 boutons).

## Ce que ce lot ne fait pas

- Le parcours n'est branché que sur la balance : le grand livre (mono-compte,
  P114) et les tableaux de la liasse gardent leur navigation native. Le motif est
  prêt (`prochainIndex`), le branchement se fera tableau par tableau.
- Pas de `PageUp` / `PageDown` : sans page explicite dans ces tableaux, ces touches
  feraient défiler la fenêtre — leur rôle naturel, qu'on ne détourne pas.
