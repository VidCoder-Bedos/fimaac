# P147 — Une sélection publiée dit ce qu'elle est

> Promesse 12 : « sélection non publiée pour la palette ⌘K ». Elle était vraie
> pour la balance (P123), les tiers (P139), le plan comptable (P142) et le grand
> livre (P146) — les quatre écrans qui cochent désormais. Ce lot les publie.

## Le défaut, mesuré

| Constat | Conséquence |
|---|---|
| `publierSelection(ecran, ids)` ne porte que des identifiants | la palette ne peut pas savoir si `"401"` est un compte, un tiers ou une écriture |
| la palette construit « valider / rejeter » **dès qu'une sélection existe** | publier la balance telle quelle aurait fait appeler `setEntryStatus("401")` — la palette aurait proposé de valider un compte |
| `if (!hasPermission(role, "accounting.validate")) return []` en tête | sans la permission comptable, même « Effacer la sélection » disparaissait |
| 4 écrans sur 5 ne publiaient rien | une sélection existait, la palette n'en savait rien |

## La règle

> **Une sélection publiée dit sa nature — et la palette ne propose que les lots
> que cette nature autorise.**

- `ecritures` → valider, rejeter, effacer (journal, et seulement avec la permission) ;
- `comptes`, `tiers`, `lignes` → **effacer seulement** : leur lot honnête est un
  export, et un export part de l'écran qui voit les lignes, pas d'une palette qui
  ne connaît que des identifiants.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/selectionNature.ts` | `NatureSelection`, `actionsOffertes(nature, n, peutValider)`, `libelleSelection(nature, n)` (accords réels : « 1 compte », « 2 lignes ») |
| `src/lib/selectionPartagee.ts` | `nature` dans l'état, `publierSelection(ecran, ids, nature = "ecritures")`, `natureDeLEcran(ecran)` |
| `src/lib/usePublierSelection.ts` | le câblage unique : publier ce qui est affiché et actionnable, effacer **sa** sélection en sortant |
| `src/pages/Accounting.tsx` | les cinq écrans publient avec leur nature : journal `ecritures`, balance et plan `comptes`, tiers `tiers`, grand livre `lignes` — l'effet écrit à la main de la P97 disparaît |
| `src/components/GlobalSearch.tsx` | commandes construites par `actionsOffertes`, libellé par `libelleSelection` (« Effacer la sélection (3 comptes sélectionnés, export à faire depuis l'écran) ») |
| `src/lib/__tests__/selectionNature.test.ts` | 13 tests · `selectionPartagee.test.ts` : deux gardes P97 réécrites (pas supprimées) |

## Mesures

- `actionsOffertes` : `ecritures` + permission → `["valider","rejeter","effacer"]` ;
  `ecritures` sans permission → `["effacer"]` ; `comptes`/`tiers`/`lignes` **même
  avec** la permission → `["effacer"]` ; `n = 0` → `[]` ;
- `libelleSelection` : « 1 écriture sélectionnée (journal) », « 3 comptes
  sélectionnés, export à faire depuis l'écran », « 2 tiers sélectionnés… », « 2
  **lignes** sélectionn**ées**… » ;
- la nature voyage : `publierSelection("/app/comptabilite", ["401"], "comptes")`
  → `natureDeLEcran` = `comptes` pour cet écran, `ecritures` (défaut) ailleurs ;
- changer de nature sur les mêmes identifiants produit un **nouvel** état ;
- vider la sélection efface aussi la nature.

## Défauts trouvés en écrivant le lot

1. **Accord faux** : « 2 lignes sélectionn**és** » — la nature a un genre,
   `libelleSelection` le porte désormais (`FEMININ`).
2. **`publierSelection` devenu export de test seul** (la garde P87 l'a vu :
   `106 > 105`) → le câblage React sort dans `usePublierSelection.ts`, qui devient
   son client applicatif ; `nommerSelection` redevient **interne**.

## Gardes exécutées en échec

| Injection | Résultat |
|---|---|
| `actionsOffertes` offrant la validation à toutes les natures + palette testant `peutValider` seule | **2 rouges** (+ la garde P97 réécrite) |
| restauration | **24/24** (P147 + P97) |

## Vérifications

`tsc --noEmit` 0 erreur · `vitest` **1555/1555** (142 fichiers) · build 12,95 s /
2 604,07 kB (gzip 740,01) · `check:conflicts` propre · `audit:dead` **959 exports,
815 vivants, 105 de test seul, 0 interne, 0 mort** · `audit:aria` **0** (249
contrôles, 303 boutons).

## Reste

- la palette **nomme** la sélection des écrans de comptes/fiches/lignes mais ne
  peut pas l'exporter : l'export reste un geste de l'écran ;
- les tableaux de la **liasse** gardent leur navigation native ;
- la sélection du grand livre n'offre pas « cocher l'écriture entière » ;
- `Libellé`/`nature` de la sélection ne survivent pas à un rechargement (état
  mémoire, comme la sélection elle-même).
