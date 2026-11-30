# P94 — Ce qui se clique à la souris se clique au clavier

> Prompt archivé avant exécution. Lot livré sur la base de la P93 (PR #108).

## Le constat

Le registre promet, depuis le point 12 : « navigation clavier des tableaux (tri,
sélection de ligne) ». Le **tri** a été livré (PR #45) ; la **sélection de ligne**
et, plus largement, tout ce qui n'existe qu'en `onClick` n'a jamais été mesuré.

Mesure faite sur l'arbre syntaxique (`typescript`), règle : un élément **rendu
en DOM** qui porte un `onClick` sans `role`, `tabIndex` et `onKeyDown` ne peut
pas être activé au clavier.

| Catégorie | Sites | Ce que ça veut dire |
|---|---|---|
| fonds de modale et de tiroir (`div`, `motion.div`) | 7 | cliquer à côté ferme — au clavier, rien à faire, mais l'élément est annoncé et cliquable |
| `<td onClick>` du journal | 3 | **le détail d'une écriture ne s'ouvre qu'à la souris** |
| `<Card onClick>` (dossiers, actes, ateliers, portail) | 7 | un dossier, une formalité, un atelier : autant d'écrans inaccessibles au clavier |
| `onClick` de simple `stopPropagation` | 1 | un faux positif : il n'active rien |

Total mesuré : **15** activations souris-seule sur 17 éléments rendus en DOM portant un `onClick`.

Un utilisateur qui navigue au clavier ne peut donc ouvrir **aucun dossier** depuis
la liste des entreprises, **aucune formalité** depuis le portail, et **aucun
détail d'écriture** depuis le journal. Ce sont les trois gestes les plus courants
du produit.

## La décision

> **Ce qui se clique à la souris se clique au clavier** — ou ne se clique pas.

1. Une seule règle, écrite une fois (`src/lib/clavier.ts`) : `touchesClavier(action)`
   rend les propriétés qui rendent un élément activable (`role="button"`,
   `tabIndex={0}`, `onKeyDown` sur Entrée et Espace, avec `preventDefault` pour
   que la page ne défile pas). Les écrans l'étalent (`{...touchesClavier(…)}`)
   au lieu de recopier trois attributs — et l'audit reconnaît cet étalement.
2. Les **fonds** (modale, palette, tiroir, menus) ne sont pas des boutons : ils
   sont **décoratifs** (`aria-hidden="true"`), et la fermeture au clavier passe
   par **Échap**, qui manquait aux menus de la barre supérieure (il existait déjà
   pour les modales et la palette).
3. Le journal ouvre son détail par un **vrai bouton** (le numéro d'écriture),
   avec `aria-expanded` : un seul point d'entrée au clavier par ligne, pas trois
   zones cliquables muettes.
4. L'audit `npm run audit:aria` gagne la règle : les éléments rendus en DOM
   (`div`, `td`, `tr`, `span`, `li`, `p`, `motion.*`, `Card`) qui portent un
   `onClick` doivent être activables (`touchesClavier`, ou `role` + `tabIndex` +
   `onKeyDown`), sauf s'ils sont `aria-hidden` ou si leur `onClick` ne fait que
   `stopPropagation`/`preventDefault`. Un composant maison rend son propre
   élément : c'est son affaire — `audit:aria` vérifie déjà que ses boutons ont un
   nom.

## Périmètre

- `src/lib/clavier.ts` (nouveau), `scripts/audit-aria.mjs` (règle et compteur),
  `src/components/AppLayout.tsx` (fonds décoratifs, Échap), `src/components/GlobalSearch.tsx`,
  `src/components/ui.tsx` (fond de modale), `src/pages/Accounting.tsx` (bouton de
  détail), `Data: Companies`, `AdminPages`, `ConformityWorkshop`, `Financials`,
  `Portal`, `StatementsWorkshop` (cartes activables).
- Tests : `clavier.test.ts` (règle pure), `nomsAccessibles.test.ts` (garde
  étendue : 0 anomalie de clavier, cas fabriqués).

## Hors périmètre

- Le **tri** au clavier (déjà livré, PR #45) ne bouge pas.
- Pas de navigation par flèches dans les tableaux (motif `grid`) : la présente
  P94 rend seulement les gestes existants atteignables.
- Aucune règle métier : ce lot ne touche que l'interaction.

## Critères d'acceptation

1. `touchesClavier(action)` : `role="button"`, `tabIndex={0}`, et un `onKeyDown`
   qui déclenche l'action sur `Enter` et sur `Espace` (en empêchant le
   défilement), jamais sur une lettre.
2. Les cartes de dossier, de formalité, d'atelier et de portail s'ouvrent avec
   Entrée et avec Espace.
3. Le détail d'une écriture s'ouvre par un bouton portant `aria-expanded`.
4. Échap ferme les menus de la barre supérieure (notifications, compte, tiroir
   mobile) ; les fonds sont `aria-hidden`.
5. `npm run audit:aria` rend **0** anomalie, compteur `cliquables` > 0, et
   échoue si l'on remet un `onClick` muet sur un `div` (vérifié sur un cas
   fabriqué).
6. `tsc`, `vitest`, `vite build`, `check:conflicts`, `audit:dead` (0 mort,
   0 interne) et `audit:aria` (0 anomalie) passent.
