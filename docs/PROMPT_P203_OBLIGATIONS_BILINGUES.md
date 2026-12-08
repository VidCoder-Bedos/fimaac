# P203 — Les obligations parlent la langue du dossier

> `Obligations.tsx` agrège cinq sources (échéances fiscales, demandes
> documentaires, déclarations, paiements, tâches) sous trois onglets (matrice,
> calendrier, calendrier légal). **97** accents hors commentaires — et deux
> choses qui n'étaient pas que des mots.

## Le défaut, mesuré

| Mesure | Avant | Après |
|---|---|---|
| accents hors commentaires, `Obligations.tsx` | **97** | **0** |
| phrases du vide tenues par `videObligations.ts` | **3** (français) | **3 × 2 langues** |
| catégories servant de libellé **et** de valeur d'URL | **5** | **5 codes** stables |
| statuts de la table `STATUS_META` en français | **12** | **0** (clés de catalogue) |
| plafond des fichiers d'écran | **2 476** | **2 380** |

Deux défauts de fond, au-delà des mots :

1. **La catégorie était un mot.** `?categorie=Fiscal` vivait dans l'adresse
   (P104) : traduire le libellé aurait cassé un lien partagé au changement de
   langue. La catégorie devient la **source** de l'obligation (`fiscal`,
   `document`, `declaration`, `payment`, `task`), valeur stable, et le mot
   s'affiche par une table — un code inconnu s'affiche tel quel (P199).
2. **Les trois phrases du vide venaient d'ailleurs.** `videObligations.ts`
   (P111 : un filtre ne félicite pas) rendait du français quel que soit le
   lecteur. La bibliothèque prend une langue, avec le français pour défaut :
   aucun appelant existant ne change, et la conjonction suit la langue
   (« catégorie « X » **et** statut « Y » » / « category “X” **and** status “Y” »).

## La règle

> **Une catégorie est un code ; un statut est une clé ; un mot s'affiche dans la
> langue du dossier.**

Trois détails qui comptent :

- **le mois du calendrier suit la langue** (`Intl.DateTimeFormat` en `en-GB` ou
  `fr-FR`) : un calendrier anglais dont l'en-tête dit « décembre » est à moitié
  traduit ;
- **le tri par statut** lit le libellé traduit (`obligationSortValue(o, key, langue)`),
  donc l'ordre suit ce que l'utilisateur voit ;
- **`Aïd el-Fitr`** reste tel quel : c'est un nom propre, il s'écrit pareil dans
  les deux langues — nommé dans le test, pas laissé par oubli.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/i18n.ts` | **84** clés `obligations.*` × 2 langues |
| `src/pages/Obligations.tsx` | 0 accent hors commentaire ; `CATEGORIE` et `STATUS_META` en clés ; mois localisés |
| `src/lib/videObligations.ts` | `langue: Langue = "fr"` ; trois phrases × 2 langues, conjonction comprise |
| `src/lib/__tests__/obligationsBilingues.test.ts` | **16 tests** |
| `src/lib/__tests__/videObligations.test.ts` | deux attentes de source mises à jour, gardes conservées |
| `src/lib/__tests__/missionsBilingues.test.ts` | plafond **2 476 → 2 380** |

## Gardes (exécutées en échec avant d'être vertes)

| Geste | Résultat |
|---|---|
| `>Centre des Obligations</h2>` remis en dur | **2 rouges** |
| `raisonVideObligations` ignorant la langue | **3 rouges** |
| catégorie revenue à `"Fiscal"` (libellé au lieu du code) | **1 rouge** |
| phrase française ajoutée dans un autre écran (plafond) | **2 rouges** |
| restauré | **16/16** |

Et deux gardes de source : les statuts **ne portent plus de `label:` en dur**
(seulement des clés), et l'écran **ne recopie plus de mois** (le seul
`Intl.DateTimeFormat` de l'écran prend la langue).

## Vérifications

- `npx tsc --noEmit` : **0** ;
- `npx vitest run` : **2056/2056** (192 fichiers) ;
- `npm run verify` : vert — exports **1053 / 907 / 107 / 0 / 0**, aria **0**,
  tables **0**, trace **113 / 108 / 5** ;
- build : **12,11 s / 2 741,45 kB** (gzip 778,95).

## Reste

- 27 fichiers d'écran, plafond **2 380** : `Accounting` **443**, `Liasse` **375**,
  `Tax` **349**, `Financials` **206**, `Documents` **119**, `Landing` **115** ;
- les bibliothèques de phrases appelées par ces écrans, à mesurer lot par lot ;
- libellés de données restants : types stockés, priorités, catégories de documents ;
- dates et montants monolingues ; seules fr et en existent ;
- traces et notifications restent françaises **par décision**, pas par oubli.
