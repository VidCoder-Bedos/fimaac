# P143 — Les tranches d'âge se règlent

> Reste de la P132 : « tranches fixes (30/60/90), pas de paramétrage par
> dossier ». En le rouvrant, un défaut plus grave est apparu dans l'export.

## Les défauts, mesurés

1. **La grille était figée** : `trancheAge` comparait à 30, 60, 90 en dur, et
   `LIBELLES_TRANCHES` était une constante de module. Un cabinet qui relance à
   15 jours lisait une grille qui n'était pas la sienne, sans pouvoir la changer.
2. **L'export CSV perdait le nom des tiers.** `exportAgedCSV` passait **chaque**
   cellule par le formatteur de nombres :

   ```ts
   r.map((c) => `"${fc(Number(c))}"`)   // fc(NaN) → 0
   ```

   Résultat mesuré par le premier test écrit pour ce lot :

   ```
   expected '"0";"0";"0";"0";"0";"0";"0";"0"' to be '"Tiers";"Type";"Non échu";…'
   ```

   L'en-tête **et** le nom du tiers sortaient en `"0"` : un fichier de balance
   âgée sans un seul nom de client.

## La règle

> **Une grille de vieillissement est un choix, et un choix se dit.** Trois bornes
> décrivent la grille ; les libellés, le tableau et le CSV en découlent. Ce qui
> ne change **jamais** avec la grille : le total d'un tiers.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/ageBalance.ts` | `SeuilsAge`, `SEUILS_AGE`, `TRANCHES_AGE` (3 grilles réelles), `seuilsTranches(id)`, `libellesTranches(seuils)`, `trancheAge(retard, seuils)` — `LIBELLES_TRANCHES` disparaît (aucun écran ne fige plus une liste) |
| `src/lib/ledger.ts` | `agedBalance(…, seuils)`, `csvAged(rows, seuils)` (pur, séparé du téléchargement), `exportAgedCSV(…, seuils)` ; noms de tiers et en-tête **en texte** |
| `src/pages/Financials.tsx` | sélecteur « Tranches de vieillissement » dans `?tranches=`, colonnes du tableau et export pilotés par la grille |
| `src/lib/__tests__/tranchesAge.test.ts` | 13 tests |
| `src/lib/__tests__/ageBalance.test.ts` | gardes P132 mises à jour (même intention, nouvelle API) |

## Mesures

| Cas | Attendu |
|---|---|
| grille par défaut | `["Non échu", "0-30 j", "31-60 j", "61-90 j", "+90 j"]` |
| grille fine `[15,30,45]` | `["Non échu", "0-15 j", "16-30 j", "31-45 j", "+45 j"]` |
| bornes par défaut, retards `-1, 0, 30, 31, 60, 61, 90, 91` | `0, 1, 1, 2, 2, 3, 3, 4` |
| bornes fines, retards `-5, 0, 15, 16, 30, 31, 45, 46` | `0, 1, 1, 2, 2, 3, 3, 4` |
| **invariant** : 5 factures de 100 000, trois grilles | total **500 000** dans les trois cas ; la répartition, elle, change |
| grille inconnue (`?tranches=inventee`) | retombe sur 30/60/90 |
| CSV | en-tête de la grille utilisée ; `"Client";"Client"` puis montants `100 000`, `500 000` |

## Gardes exécutées en échec

| Injection | Résultat |
|---|---|
| `trancheAge` revenu aux bornes 30/60/90 en dur, libellés décalés, écran sans `seuils` | **7 rouges** |
| restauration | **13/13** (et **26/26** avec les gardes P132) |

Deux gardes de la P132 ont dû être **réécrites**, pas supprimées : elles
vérifiaient une liste figée (`...LIBELLES_TRANCHES`) et une colonne constante ;
elles vérifient maintenant la grille passée en paramètre. `LIBELLES_TRANCHES`
est supprimé — un export de plus n'existait que pour ses tests, et le plafond de
`audit:dead` (105 exports de test seul) est **tenu**, pas relevé.

## Vérifications

`tsc --noEmit` 0 erreur · `vitest` **1502/1502** (138 fichiers) · build 12,51 s /
2 598,07 kB · `check:conflicts` propre · `audit:dead` **948 exports, 0 mort,
0 interne, 105 de test seul** · `audit:aria` **0** (245 contrôles, 300 boutons).

## Reste

- trois grilles prédéfinies, pas de bornes libres (un champ libre dans une URL se
  valide mal et se relit mal) ;
- la grille n'est pas **mémorisée par dossier** : elle vit dans l'adresse, donc
  par lien, pas par paramètre ;
- l'échéancier n'affiche pas de tranches (il trie par échéance) : l'invariant de
  total n'a donc pas de second lecteur à confronter ;
- `csvAged` formate les montants en français (`100 000`) : un outil qui attend un
  décimal brut devra passer par un autre export.
