# P204 — La page publique parle la langue du dossier

> `Landing.tsx` est la seule page qu'un visiteur voit **avant** de se connecter :
> argumentaire, huit modules, six engagements, quatre plans, cinq pays. C'est
> aussi la page où le français coûtait le plus cher — un cabinet anglophone
> jugeait le produit sur un texte qu'il ne lisait pas.

## Le défaut, mesuré

| Mesure | Avant | Après |
|---|---|---|
| accents hors commentaires, `Landing.tsx` | **115** | **0** |
| modules (titre + description) en dur | **8 + 8** | **16 clés** |
| plans : période, description, prestations, appel à l'action | **4 × 4** | **clés** |
| noms de pays portant une graphie française | **1** (« Côte d'Ivoire ») | **clé** (`en` : « Ivory Coast ») |
| plafond des fichiers d'écran | **2 265** | **2 265** (2 380 avant le lot) |

## La règle

> **Un mot affiché passe par le catalogue ; une donnée garde sa forme.**

Trois structures portaient des mots là où il fallait des clés :

1. **`MODULES`** — huit modules × deux phrases. Chaque entrée porte désormais
   `t: Cle` et `d: Cle` : un module ajouté sans traduction **ne compile pas**.
2. **`PLANS`** — les prix et les noms sont des **données** ; la période, la
   description, les prestations et l'appel à l'action sont des **mots**. Le nom
   du plan d'essai (« Essai ») se traduit, les trois autres sont des noms de
   produit (« Starter », « Pro », « Enterprise ») — mais passent par le même
   chemin, pour qu'aucune exception ne s'installe.
3. **`COUNTRIES`** — des noms de pays : « Côte d'Ivoire » s'écrit « Ivory
   Coast » en anglais. Ce sont des clés, pas cinq chaînes recopiées.

Deux détails qui comptent :

- le **titre animé** découpait la phrase en quatre mots avec `i < 3` : il découpe
  désormais selon la longueur de la traduction (`i < mots.length - 1`), sinon un
  titre anglais plus court collait ses espaces ;
- le **séparateur des montants** suit la langue du lecteur (`fr-FR` / `en-GB`) :
  un prix « 35 000 » ne se lit pas « 35,000 ».

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/i18n.ts` | **111** clés `landing.*` × 2 langues |
| `src/pages/Landing.tsx` | 0 accent ; `MODULES`, `PLANS`, `COUNTRIES`, `ATOUTS` en clés ; `fcfaShort(n, langue)` |
| `src/lib/__tests__/landingBilingue.test.ts` | **12 tests** |
| `src/lib/__tests__/missionsBilingues.test.ts` | plafond **2 380 → 2 265** |

## Gardes (exécutées en échec avant d'être vertes)

| Geste | Résultat |
|---|---|
| `>Tout le cycle…</h2>` remis en dur | **1 rouge** |
| « Petits cabinets » recopié en anglais | **1 rouge** |
| découpage figé du titre (`i < 3`) | **1 rouge** |
| phrase française ajoutée dans un autre écran (plafond) | **1 rouge** |
| restauré | **12/12** |

La garde de parité a dû être **renforcée** en cours de lot : « Petits cabinets »
n'a ni accent ni article, et passait sous le filtre habituel. Un second filtre
nomme les mots **français seulement** (`petits`, `utilisateurs`, `jours`,
`choisir`…) — et c'est lui qui a rendu le mutant rouge.

## Vérifications

- `npx tsc --noEmit` : **0** ;
- `npx vitest run` : **2068/2068** (193 fichiers) ;
- `npm run verify` : vert — exports **1053 / 907 / 107 / 0 / 0**, aria **0**,
  tables **0**, trace **113 / 108 / 5** ;
- build : **12,83 s / 2 753,14 kB** (gzip 780,96).

## Reste

- 26 fichiers d'écran, plafond **2 265** : `Accounting` **443**, `Liasse` **375**,
  `Tax` **349**, `Financials` **206**, `Documents` **119** ;
- les bibliothèques de phrases appelées par ces écrans, à mesurer lot par lot ;
- libellés de données restants : types stockés, priorités, catégories de documents ;
- dates et montants monolingues (les **séparateurs** suivent la langue, pas les
  formats) ; seules fr et en existent ;
- traces et notifications restent françaises **par décision**, pas par oubli.
