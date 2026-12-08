# P202 — Les quatre modules d'opérations parlent la langue du dossier

> `Operations.tsx` n'est pas un écran : c'est **quatre** entrées de navigation —
> Banque, Immobilisations, Stocks, Paie — dans un seul fichier. C'est le plus
> gros gain par heure des écrans restants, et le premier lot qui touche un écran
> **et** la mécanique `texteur`.

## Le défaut, mesuré

| Mesure | Avant | Après |
|---|---|---|
| accents hors commentaires, `Operations.tsx` | **128** | **0** |
| lignes portant du français | **64** | **0** |
| phrases en dur (titres, libellés, vides, en-têtes) | **~95** | **0** |
| `aria-label` en français | **4** | **0** |
| `toast` en français | **4** | **0** |
| plafond des fichiers d'écran | **2 603** | **2 476** |

Le français n'était pas seulement dans les titres : il était dans ce qu'un
lecteur d'écran **lit** (« Supprimer l'article Stylos »), dans les notifications
transitoires (« 3 transaction(s) rapprochée(s) automatiquement. »), et dans les
`placeholder` de formulaire.

## La règle

> **Ce qu'un écran montre se dit dans la langue du dossier ; ce qu'il enregistre
> garde son mot.**

Trois choses ont changé au-delà des mots :

1. **`texteur` remplit les `{places}`.** `tr("operations.releve", { n: 12 })`
   rend « Relevé (12) ». Une place non fournie **reste visible** (`{n}`) — c'est
   la règle des refus (P200), désormais partagée : une seule implémentation,
   `remplirPlaces`, dans `i18n`.
2. **Les `aria-label` sont traduits.** Un écran anglais dont les boutons-icônes
   s'annoncent en français n'est pas traduit : il est traduit à moitié.
3. **Deux valeurs par défaut restent françaises**, nommément : `Fournitures` et
   `Lomé`, pré-remplies dans le formulaire d'article. Ce sont des **données**
   que l'utilisateur peut changer, pas des phrases d'écran.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/i18n.ts` | **135** clés `operations.*` × 2 langues ; `remplirPlaces` ; `texteur(langue)(cle, params?)` |
| `src/lib/refusAction.ts` | utilise `remplirPlaces` (une seule règle de place, deux usages) |
| `src/pages/Operations.tsx` | **0** accent hors commentaires ; 4 × `const tr = texteur(db.preferences.langue)` |
| `src/lib/__tests__/operationsBilingues.test.ts` | **13 tests** |
| `src/lib/__tests__/missionsBilingues.test.ts` | plafond **2 603 → 2 476** ; `Operations` a son propre zéro (valeurs stockées retirées nommément) |
| `src/lib/__tests__/parametresBilingues.test.ts` | attente de signature mise à jour, garde conservée |

## Gardes (exécutées en échec avant d'être vertes)

| Geste | Résultat |
|---|---|
| `>Banque & rapprochement</h2>` remis en dur | **2 rouges** |
| `operations.stocks.titre` laissé « Stocks » en anglais | **1 rouge** |
| une place `{n}` perdue dans le français | **3 rouges** |
| `texteur` qui n'applique pas les places | **1 rouge** |
| une phrase française ajoutée dans un autre écran (plafond) | **2 rouges** |
| restauré | **13/13** |

La garde des places est nouvelle : **les deux langues doivent porter les mêmes
places** — sans elle, une traduction anglaise pouvait perdre le `{n}` sans que
rien ne le dise.

## Vérifications

- `npx tsc --noEmit` : **0** ;
- `npx vitest run` : **2040/2040** (191 fichiers) ;
- `npm run verify` : vert — exports **1053 / 907 / 107 / 0 / 0**, aria **0**,
  tables **0**, trace **113 / 108 / 5** ;
- build : **13,10 s / 2 731,15 kB** (gzip 776,77).

## Reste

- 28 fichiers d'écran, plafond **2 476** — les plus gros : `Accounting` **443**,
  `Liasse` **375**, `Tax` **349**, `Financials` **206** ;
- les bibliothèques de phrases appelées par ces écrans (`videOperations` ?
  `missingFor`) — à mesurer avant le prochain lot ;
- libellés de données restants : types stockés, priorités, catégories de documents ;
- dates et montants monolingues ; seules fr et en existent ;
- traces et notifications restent françaises **par décision**, pas par oubli.
