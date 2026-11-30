# P91 — Un export que seul un test importe n'est pas une API

> Prompt archivé avant exécution. Lot livré sur la base de la P90 (PR #105).

## Le constat

L'audit (`npm run audit:dead`) compte **111 exports** classés « vivants mais
utilisés seulement par des tests ». Le registre les traînait depuis la P87 :
« à trancher, séparément ». Un export de test seul n'est pas une faute en soi,
mais il cache trois choses très différentes, et personne ne les avait séparées :

| Cas | Nombre | Ce que ça veut dire |
|---|---|---|
| le code sert son propre module | 98 | l'export est une **couture de test** : le code vit, c'est le mot `export` qui n'a d'usage que dans les tests |
| le code ne sert **personne** | **13** | le test est le seul client : la fonction est une promesse que rien ne tient |
| le code n'existe que pour les tests | — | à supprimer avec son test, ou à brancher |

Les 13 sans aucun usage interne :

`actions.tvaCreditReporte` · `actions.fiscalCheckDecisionsFor` ·
`contrast.describeContrast` · `contrast.bestTextRatio` · `engine.runEngine` ·
`etatsMapping.unmappedCodes` · `manualNotes.describeCompletion` ·
`ongletUrl.urlAvecOnglet` · `palette.TEXT_MIN` · `palette.rampColors` ·
`palette.rampIsReadable` · `pays.zoneDe` · `toast.resetToasts`

## La décision

> Un export que seul son test appelle doit **tenir une promesse** : soit
> l'application s'en sert, soit il nomme une règle qu'on veut mesurer, soit il
> disparaît. Le test ne tient pas une promesse à lui seul.

Trois verdicts, un par export, et une **garde** qui empêche la liste de grossir.

### Supprimés (8) — doublons d'un chemin vivant, ou promesse vide

- `actions.tvaCreditReporte` — refait à la main ce que `generateTvaDeclaration`
  fait par libellé (`tvaCreditDePeriode` + `previousMonth`) ; et son hypothèse
  « mois précédent » est fausse pour un trimestriel.
- `etatsMapping.unmappedCodes` — doublon de `computePostes().nonMappes`, qui
  porte en plus **les montants** des comptes non couverts.
- `ongletUrl.urlAvecOnglet` — aucun appelant, aucun doublon : la couture
  `useOngletUrl` passe par `setParams`, jamais par une chaîne d'URL.
- `pays.zoneDe` — `paysInfo(...)?.zone` le dit déjà, et les écrans lisent `PAYS`.
- `contrast.describeContrast` — un résumé « prêt à être affiché dans un audit »
  qu'aucun écran n'affiche.
- `palette.rampColors` — personne ne demande « les n premières teintes » : les
  séries prennent `rampColor(i)`.
- `palette.rampIsReadable` — le test mesure déjà chaque teinte ; la fonction
  n'ajoutait qu'un second chemin vers le même seuil.
- `palette.TEXT_MIN` — supprimé de `palette.ts` : le seuil 4,5:1 est défini une
  fois dans `contrast.ts`, où `wcagLevel` l'emploie (avec `NON_TEXT_MIN`).

### Branchés (2) — l'application en avait besoin

- `manualNotes.describeCompletion` — l'écran Liasse affichait « X/Y saisie(s) »
  sans dire **lesquelles restent**. La phrase existe depuis la P17 et n'était
  affichée nulle part : elle remplace le compteur.
- `actions.fiscalCheckDecisionsFor` — deux écrans (`Financials`, `Tax`)
  refiltraient le même tableau à la main. La fonction devient un **sélecteur
  pur** (la liste en premier paramètre, comme `tvaGrid`) : lecture unique, et
  la réactivité de `useDB()` est préservée.

### Gardés (3) — des règles nommées, pas des commodités

- `engine.runEngine` — oracle de contre-vérification, déjà documenté et gardé
  par `engineOracle.test.ts` (aucun import hors `__tests__`).
- `contrast.bestTextRatio` — nomme la question « même la meilleure encre
  échoue-t-elle ? », que `surfaces.test.ts` pose sur les couleurs venues des
  données.
- (Et, révélés par les suppressions, quatre exports qui n'avaient plus d'usage
  interne une fois `rampIsReadable` et `zoneDe` partis : `contrast.PALETTE`,
  `contrast.NON_TEXT_MIN`, `contrast.wcagLevel`, `pays.paysInfo` — donnée de
  référence et seuils WCAG, gardés et justifiés dans la garde.)
- `toast.resetToasts` — remise à zéro de l'état de module : le seul moyen de
  tester un magasin global.

### Consolidé : un seuil, une définition

`palette.ts` redéfinissait `NON_TEXT_MIN = 3` **et** `TEXT_MIN = 4.5` à côté de
`contrast.ts`. Les seuils vivent désormais dans `contrast.ts` (`TEXT_MIN`,
`TEXT_LARGE_MIN`, `NON_TEXT_MIN`), où `wcagLevel` les emploie : un seuil qui
change change partout.

### La garde

`exportsMorts.test.ts` exige que l'ensemble des exports « aucun usage
applicatif, aucun usage interne » soit **exactement** les sept règles nommées
ci-dessus, et que le compte des exports de test seul ne remonte pas au-dessus de
son niveau d'après-lot. Un export ajouté demain qui ne vivrait que par son test
fait échouer la CI : il faudra l'écrire, pas le laisser passer.

## Périmètre

- `src/lib/contrast.ts`, `src/lib/palette.ts`, `src/lib/pays.ts`,
  `src/lib/etatsMapping.ts`, `src/lib/ongletUrl.ts`, `src/lib/actions.ts`,
  `src/pages/Liasse.tsx`, `src/pages/Financials.tsx`, `src/pages/Tax.tsx`.
- Tests : `contrast`, `palette`, `surfaces`, `pays`, `etats`, `ongletUrl`,
  `creditTva`, `fiscalCheckDecisions`, `manualNotes`, `exportsMorts`.

## Hors périmètre

- Les 98 exports dont le code vit dans son module : ils restent des coutures de
  test, **comptées et visibles** dans l'audit. Les refermer un par un est un
  chantier de tests, pas de produit.
- Aucun changement de calcul : la P91 retire du code mort et branche du code
  déjà écrit, elle ne modifie aucune règle comptable.

## Critères d'acceptation

1. Les sept suppressions ne laissent aucun test rouge : les assertions portent
   sur le chemin vivant (`computePostes().nonMappes`, `paysInfo().zone`,
   `tvaCreditDePeriode`, mesure directe de `contrastRatio`).
2. L'écran Liasse dit **quelles** notes manuelles restent, plus seulement
   combien sont saisies.
3. `Financials` et `Tax` lisent les décisions de contrôle fiscal par la même
   fonction ; aucune copie du filtre ne subsiste.
4. `NON_TEXT_MIN` et `TEXT_MIN` n'ont plus qu'une définition, dans `contrast.ts`.
5. La garde échoue si un export « test seul sans usage interne » apparaît hors
   liste (vérifié en la faisant échouer volontairement).
6. `tsc`, `vitest`, `vite build`, `check:conflicts`, `audit:dead` (0 mort,
   0 interne) et `audit:aria` (0 anomalie) passent.
