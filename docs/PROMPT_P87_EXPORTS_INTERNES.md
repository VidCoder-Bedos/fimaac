# P87 — Un export que personne n'importe n'est pas une API

> Prompt archivé avant exécution. Lot livré sur la base de la P86 (PR #101).

## Le constat

La P83 a rendu l'audit des exports honnête et supprimé les **79 exports morts**
(ceux que personne ne référençait, pas même leur fichier). L'audit continue
d'en compter **225** dans une autre catégorie, qu'il nomme « internes » : le code
est **vivant** — son propre fichier l'utilise — mais le mot `export` ne sert à
rien, puisque aucun autre module ne l'importe.

Mesure sur `7e21a94` (`node scripts/dead-exports.mjs`) :

```
· vivants (au moins un module applicatif) : 669
· vivants mais utilisés seulement par des tests : 111
· vivants mais référencés seulement dans leur fichier (export inutile) : 225
· MORTS (aucune référence nulle part) : 0
· modules archivés : 39
```

Les 225 sont répartis sur **69 fichiers**, avec des concentrations parlantes :
`src/lib/engine/agregateurs.ts` (29), `src/lib/types.ts` (17), `analytics.ts` (9),
`obligations.ts` (9), `actions.ts` (7).

Pourquoi c'est un problème, et pas du rangement : un `export` est une **promesse
de contrat**. Quelqu'un lit `export function computeResultatFiscal()` dans
`agregateurs.ts` et croit que c'est la porte d'entrée du module ; le retirer ne
casse rien aujourd'hui, mais le laisser laisse croire qu'un autre module en
dépend — et c'est exactement ce qui a produit, pendant des mois, un audit qui
annonçait « 478 exports sans usage » sans distinguer les trois cas.

## La décision

> Ce qu'un fichier exporte, c'est ce que les autres fichiers utilisent. Un nom
> que seul son fichier appelle reste local — et l'audit ne doit plus en trouver.

Deux gestes, un seul outil :

1. **`scripts/retirer-exports-morts.mjs`** apprend le mode `--internes` : il
   retire le **mot** `export` (la déclaration reste, le code est vivant), avec
   trois garde-fous :
   - une déclaration qui porte plusieurs noms (`export const a, b`) n'est
     touchée que si **tous** ses noms sont internes — sinon on casserait `b` ;
   - un `export default` n'est **jamais** touché (c'est l'API d'une page) ;
   - un nom exporté par une liste (`export { X }`, `export type { X }`) est
     retiré de la liste, pas de sa déclaration.
   La réécriture se fait sur l'**AST** (`typescript`), comme la P83 — jamais au
   balayage d'accolades.
2. **`src/lib/__tests__/exportsMorts.test.ts`** gagne un garde-fou : le compte
   des exports internes doit rester à **0**. Un nouvel export inutile fera donc
   échouer la suite, au même titre qu'un export mort.

## Ce qui n'est pas touché

- Les **111 exports de test seul** : leur sort est une autre décision (le code
  sert d'oracle de contre-vérification ; on ne le referme pas sans le remplacer).
- Les **39 exports archivés** (`src/lib/archive/`, en-tête « ARCHIVÉ »).
- Les `.d.ts` (déclarations ambiantes, pas des exports de l'application).
- Aucun changement de comportement : les 225 noms restent appelés exactement au
  même endroit, depuis leur propre fichier.

## Critères d'acceptation

1. `node scripts/retirer-exports-morts.mjs --internes --appliquer` retire les
   **225** exports internes, sans aucun « non retirable ».
2. `node scripts/dead-exports.mjs` → **0** export interne, **0** export mort,
   **111** exports de test seul et **39** archivés inchangés ; le total baisse
   des seuls exports refermés.
3. `tsc --noEmit` : 0 erreur (les 225 noms restent accessibles là où ils
   servent).
4. `vitest run` : la suite complète passe, y compris le nouveau garde-fou
   « 0 interne ».
5. `vite build` et `check:conflicts` passent ; la démonstration est inchangée
   (tous les tests fiscaux, bilanciels et de paie restent verts).
6. Un export futur référencé seulement par son fichier fait échouer
   `exportsMorts.test.ts` avec la marche à suivre
   (`node scripts/retirer-exports-morts.mjs --internes`).
