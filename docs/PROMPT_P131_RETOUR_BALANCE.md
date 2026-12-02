# P131 — Le compte qu'on regardait se retrouve dans la balance

> Referme la dette « pas de lien inverse grand livre → balance » (assumée en
> P115). L'aller simple devient un aller-retour — et l'adresse porte le compte.

## Le défaut, mesuré

Depuis P115, la balance ouvre le grand livre d'un compte : une icône, puis
`?onglet=grand-livre&compte=401`. Le retour n'existait pas. Pour revoir ce compte
dans la balance, il fallait retrouver l'onglet, puis la classe, puis la ligne —
au milieu d'une centaine.

## La règle

> **Un aller-retour ne perd pas ce qu'on regardait.**

- Le grand livre revient sur **la balance de la classe du compte** (classe 4 pour
  `401`) : `?onglet=balance&classe=4`.
- Il **garde `compte=401`** dans l'adresse. Ce n'est pas un détail : c'est ce qui
  permet à la balance de **surligner la ligne** du compte, sans quoi on retombe
  sur une classe entière sans savoir laquelle on cherchait. Une seule écriture
  d'URL suffit (`useLienEcran` recompose depuis l'adresse courante, P115).
- **On ne surligne que ce qui est visible** : si le compte n'apparaît pas dans les
  lignes affichées (filtre changé, compte sans mouvement), rien n'est surligné et
  la phrase de rappel disparaît — l'écran ne prétend rien. Même règle que la
  sélection de P123, qui ne coche qu'à vue.

## Livré

- `src/lib/balanceAdressee.ts` — `compteSurligne(recu, codesAffiches)` (pure).
- `src/pages/Accounting.tsx` — `LedgerView` reçoit `onRetour` et affiche « Voir
  dans la balance » ; la page compose `retourBalance` (`classe` via
  `classeDuCompte`) ; `BalanceView` relit `?compte=`, surligne la ligne
  (`aria-current`, anneau indigo) et affiche « Compte 401 reçu du grand livre :
  sa ligne est surlignée. »
- `src/lib/__tests__/lienBalance.test.ts` — 8 tests.

## Mesures

- `lienEcran("balance", …, "classe", "4", …, "onglet=grand-livre&compte=401")`
  → `?onglet=balance&classe=4&compte=401` : l'onglet de départ a disparu, la
  classe est posée, le compte est **conservé**.
- `classeDuCompte("601") → "6"` ; `("") → ""` ; `("X99") → ""`.
- `compteSurligne("401", ["401", …]) → "401"` ; `("401", ["601"]) → ""` ;
  `("")`, `("   ")` → `""`.
- Garde vérifiée **en échec** : surlignage détourné et `aria-current` retiré →
  **2 tests** tombent ; restauré → 8/8.

## Cycle

`tsc` 0 · `vitest` **1345/1345** (126 fichiers, 8 nouveaux) · build 13,58 s /
2 581,12 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne**
(914 exports, 104 de test seul) · `audit:aria` **0** (239 contrôles, 295 boutons).

## Reste

- La balance **surligne** mais ne défile pas jusqu'à la ligne : sur un compte en
  bas de classe, il faut la chercher à l'œil (le tri par code la rapproche).
- Le retour ne porte pas l'exercice ni la période : le grand livre n'en a pas
  d'adresse non plus.
