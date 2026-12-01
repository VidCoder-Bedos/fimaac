# P125 — Le parcours ne vole pas le clavier de ses boutons

> Suite directe de P124. P124 a rendu les lignes de la balance focusables et a
> branché les flèches. Ce lot corrige le défaut que P124 a créé, et étend le
> motif au plan des tiers.

## Le défaut, mesuré

Dans `BalanceView`, `deplacerFocus` écoutait `onKeyDown` sur le `<tr>`. Une ligne
contient pourtant **des contrôles** : la case à cocher de sélection (P123) et le
bouton « grand livre ». Or un `keydown` **remonte** du contrôle à la ligne.

Conséquence : au clavier,

- `Entrée` sur la **case à cocher** cochait le compte *et* ouvrait la fiche du
  compte — deux gestes pour une touche ;
- une **flèche** pressée sur le bouton « grand livre » téléportait le focus dans
  une autre ligne, en quittant le bouton qu'on venait d'atteindre.

Aucun test ne pouvait le voir : P124 ne testait que `prochainIndex`, une fonction
qui ne sait pas *qui* a le focus.

## La règle

> **Une touche appartient d'abord au contrôle qui a le focus.** La ligne ne prend
> la main que si c'est **elle-même** qui l'a — l'égalité `target === currentTarget`.

Trois gestes, un seul endroit qui les décide (`gesteTableau`) :

| Touche, focus sur la ligne | Geste |
|---|---|
| `Entrée` | `ouvrir` — ce que faisait le double-clic |
| `ArrowDown` `ArrowUp` `Home` `End` | `deplacer` — borné, jamais circulaire |
| tout le reste, **ou** focus sur un contrôle | `laisser` — le navigateur décide |

## Le second tableau

Le **plan des tiers** (onglet Tiers) porte un vrai geste par ligne — « Consulter »
la fiche — et trois boutons dans la ligne. Il reçoit le même parcours : une seule
ligne tabulable, flèches bornées, `Home`/`End`, **`Entrée` = « Consulter »**, et
la garde ci-dessus si bien que la corbeille garde ses touches.

## Livré

- `src/lib/navigationTableau.ts` — `gesteTableau(touche, focusSurLaLigne)` ;
  `prochainIndex` accepte désormais n'importe quelle touche et **ne déplace rien**
  hors parcours ; `estToucheTableau` devient **interne** (une seule porte).
- `src/pages/Accounting.tsx` — `BalanceView` : garde `target === currentTarget` ;
  `TiersView` : `tabIndex` mobile, `onFocus`, `onKeyDown`, `Entrée`, `aria-label`
  du tableau, `title` de ligne.
- `src/lib/__tests__/navigationTableau.test.ts` — 18 tests (12 de P124, 6 de P125).

## Mesures

- `gesteTableau("Enter", false) === "laisser"` — Entrée sur une case ne coche
  **que** ce qu'elle doit cocher ; `gesteTableau("Enter", true) === "ouvrir"`.
- `prochainIndex(2, "PageDown", 5) === 2` — une touche hors parcours ne bouge pas.
- Garde vérifiée **en échec** : garde remplacée par `true` et `tabIndex` des tiers
  retiré → 2 tests tombent ; restauré → 18/18.
- Cycle complet : `tsc` 0 · `vitest` **1279/1279** (121 fichiers) · build 12,59 s /
  2 576,22 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne**
  (902 exports, 105 de test seul) · `audit:aria` **0** (238 contrôles, 293 boutons).

## Reste

- Parcours branché sur **deux** tableaux (balance, plan des tiers) ; grand livre
  mono-compte et tableaux de liasse gardent la navigation native.
- `PageUp`/`PageDown` volontairement non détournés : ils gardent leur rôle de
  défilement.
