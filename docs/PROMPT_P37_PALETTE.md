# PROMPT — Lot 41 : une palette séquentielle mesurée, à la place des dérogations

> Prompt rédigé **avant** exécution, exécuté immédiatement.

## Contexte constaté (registre, point 12, reste)

La PR #47 a rendu lisible tout ce qui porte du texte : encre choisie par la
mesure, seuils corrigés. Elle a laissé une dette, écrite noir sur blanc dans le
registre :

> Reste : les **teintes claires des barres de composition** (`#34d399`,
> `#a78bfa`…), qui demandent une palette séquentielle dédiée.

Le test de la PR #47 les **tolérait** par dérogation motivée (`PALE_ALLOWED`,
neuf entrées). Une dérogation documentée reste un écart : mesurées sur le fond
des cartes, ces teintes tombent entre **1,9:1 et 2,6:1** pour un minimum de
**3:1** (WCAG 1.4.11, élément graphique porteur d'information). Elles sont
employées là où la couleur **est** l'information : la barre de composition des
charges et celle des produits, où la légende associe une part à une teinte.

Aggravant : les couleurs de catégories vivaient en **deux endroits** —
`analytics.ts` (16 hexadécimaux attachés aux catégories) et `Dashboard.tsx`
(sa propre liste de 6 + 5, différente). Dans `analytics.ts`, le champ `color`
n'était **lu par personne** : de la couleur morte, dupliquée.

## Spécification

| # | Exigence | Traduction |
|---|---|---|
| 1 | Une seule source de couleur | `src/lib/palette.ts` : rampes de charges et de produits, encres de série, seuils — les écrans les **lisent** |
| 2 | Chaque teinte mesurée | toute teinte de rampe **≥ 3:1** sur le fond des cartes, vérifié par test |
| 3 | Deux parts voisines se distinguent | rampes ordonnées par **luminance décroissante**, écart ≥ 0,25 point de contraste entre deux pas |
| 4 | Jamais de teinte inventée | au-delà de la rampe, `rampColor` **recommence** la rampe (la légende nomme les parts) |
| 5 | Déterministe | même index → même teinte, valeurs négatives ou non finies ramenées dans la rampe |
| 6 | Plus aucune dérogation | les six entrées `PALE_ALLOWED` du tableau de bord **disparaissent** (seuls les halos décoratifs restent) |
| 7 | Plus de couleur morte | `analytics.ts` perd ses 16 hexadécimaux et son champ `color` jamais lu |
| 8 | Un seul trio de seuils | `seuilInk(score)` remplace le trio `#059669 / #d97706 / #ef4444` recopié dans quatre écrans (le rouge ne tenait que 3,76:1) |

## Décisions

| Décision | Raison |
|---|---|
| Deux rampes, pas une | charges et produits sont deux familles opposées : indigo→fuchsia d'un côté, vert profond→vert d'eau de l'autre. Une rampe unique obligerait à colorer une charge comme un produit. |
| L'ordre suit la luminance, pas la teinte | ce qui distingue deux parts voisines dans une barre de 28 px, c'est l'écart de clarté ; l'ordre des teintes n'y change rien. |
| Au-delà de la rampe, on recommence | une onzième part cyclique reste lisible et nommée ; une teinte pâle inventée ne le serait pas. Le test mesure les vingt premiers pas. |
| Les encres de série **sont** des pas de rampe | une série unique (CA, charges, trésorerie) reprend la teinte de sa famille : l'unicité exigée porte donc sur les rampes, pas sur les encres. |
| Le pourcentage de la barre garde sa pastille blanche | il porte du texte : il ne prend jamais la couleur de la part (règle de la PR #47, conservée). |
| `#6366f1` par défaut des graphiques devient `SERIE_INK.ca` | une valeur par défaut est une couleur choisie : elle doit venir de la palette, pas d'une chaîne recopiée six fois. |

## Fichiers touchés

`src/lib/palette.ts` (nouveau : deux rampes, encres, seuils, `rampColor`) ·
`src/pages/Dashboard.tsx` (13 hexadécimaux → 0 ; compositions sur `rampColor`) ·
`src/lib/analytics.ts` (16 hexadécimaux et un champ mort supprimés) ·
`src/components/charts.tsx` (défauts et trio de seuil) ·
`src/pages/Financials.tsx`, `src/pages/ConformityWorkshop.tsx` (`seuilInk`) ·
`src/lib/__tests__/palette.test.ts` (nouveau, 14 tests) ·
`src/lib/__tests__/surfaces.test.ts` (dérogations retirées, garde « zéro hex »).

## Vérifications attendues

`tsc` 0 erreur · `vitest` complet · build · `check:conflicts` · dossier de
démonstration inchangé (**CA 20 190 000**, résultat **−479 805**, net de TVA
**2 473 332**) · contraste minimal des parts affichées : **5,70:1**.
