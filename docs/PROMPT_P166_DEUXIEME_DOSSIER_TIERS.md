# P166 — Le second dossier de la démonstration a ses tiers

> Reste de la promesse (5), « société 2 sans tiers » (P107).

## Le défaut, mesuré

Le dossier de démonstration porte **deux** sociétés : `co-demo` (SARL Technologie
Lomé) et `co-demo-2` (Distribution Golfe SARL), celle du portail client.

| Dossier | Tiers | Écritures | Périodes | Exercice | Mission |
|---|---|---|---|---|---|
| SARL Technologie Lomé | **9** | 102 | 12 | 1 | 2 |
| Distribution Golfe SARL | **0** | 0 | 12 | 1 | 1 |

Basculer sur le second dossier donnait donc :

- un **plan des tiers vide** ;
- un **sélecteur de tiers** de la saisie vide ;
- un écran « Tiers manquants » sans rien à montrer ;
- une balance âgée sans bénéficiaire ni tiers.

Or la démonstration existe pour montrer un cabinet qui **tient plusieurs
dossiers** : un second dossier sans un seul tiers ne montre pas un dossier en
préparation, il montre un écran qui ne dit rien.

## La règle

> **La démonstration montre deux dossiers tenus, pas un dossier et son ombre.**

- **6** tiers nommés d'après l'activité du dossier (distribution de matériel
  informatique) : **3 clients** sur le collectif `4111`, **3 fournisseurs** sur
  `4011`, chacun avec sa ville, son NIF et sa condition de règlement ;
- les codes auxiliaires sont **propres au dossier** : les deux dossiers ont un
  `CLI001`, et c'est le dossier qui fait foi (aucune fusion d'un écran à l'autre) ;
- **aucune écriture** n'est ajoutée : le dossier 1 garde ses **102** écritures et
  ses **9** tiers, aucun chiffre de la démonstration ne bouge, et aucune ligne
  d'écriture ne désigne un tiers du second dossier.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/seed.ts` | `tiersSecondDossier` (6 tiers) et `tiers: [...tiers, ...tiersSecondDossier]` |
| `src/lib/__tests__/demoSecondDossier.test.ts` (nouveau) | 7 tests |
| `src/lib/__tests__/thirdParties.test.ts` · `tiersDemo.test.ts` | gardes P75/P107 recalées sur les **tiers du dossier** (9 et 6, et non le total) |

## Mesures

- tiers : **15** au total — **9** pour le dossier 1, **6** pour le dossier 2
  (avant : 9 et **0**) ;
- dossier 2 : 3 clients `4111` (`CLI001`–`CLI003`), 3 fournisseurs `4011`
  (`FOU001`–`FOU003`) ; codes uniques dans chaque dossier ; le même `CLI001`
  existe dans les deux ;
- `tiersEligibles(db.tiers, "4111", co-demo-2)` → exactement les **3** clients du
  dossier 2 ; `tiersForAccount(db.tiers, "4011", co-demo-2)` → **6** (la liste
  d'affectation du dossier) ;
- écritures : dossier 1 = **102**, dossier 2 = **0**, aucune ligne ne désigne un
  tiers du second dossier.

## Gardes exécutées en échec

| Injection | Rouges |
|---|---|
| le second dossier retiré du seed (`tiers: [...tiers, ...tiersSecondDossier]` → `tiers`) | **5** |
| restauration | **7/7** |

## Vérifications

`tsc --noEmit` 0 erreur · `vitest` **1700/1700** (156 fichiers) · `npm run verify`
vert (conflits, `tsc`, trois audits, tests, build 10,30 s / 2 627,41 kB, gzip
746,11) · `audit:dead` **975 exports, 831 vivants, 105 de test seul, 0 inutile,
0 mort** · `audit:aria` **0** · `audit:tables` **0**.

## Reste

- le second dossier reste **sans écriture** : balance, journal, TVA et liasse y
  sont vides — un dossier de tiers n'est pas un dossier tenu jusqu'au bout ;
- ses tiers n'ont **aucun mouvement** : ni balance âgée, ni encours, ni lettrage
  à montrer ;
- ses 12 périodes et son exercice existent **sans pièce** : le contrôle
  d'héritage n'a rien à dire, et c'est cohérent, mais cela ne montre pas une
  clôture ;
- la fiche société du dossier 2 n'a ni adresse ni téléphone (seuls NIF, RCCM et
  activité sont renseignés) : le premier dossier reste le dossier « complet ».
