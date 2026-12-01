# P113 — La balance a une adresse, et ses totaux disent sur quoi ils portent

## Le défaut, mesuré

La balance générale est le seul tableau du projet qui montre **tous** les comptes
à la fois — 32 lignes sur la démonstration, davantage en réel — et :

1. **les cartes « Classe 1 … Classe 9 » du haut étaient décoratives** : elles
   affichaient un solde, on ne pouvait pas cliquer dessus ;
2. **l'onglet vit dans l'URL depuis P77 mais rien d'autre** : on peut envoyer
   « la balance », jamais « la balance de la classe 4 » ;
3. **les totaux et le contrôle d'équilibre étaient calculés sur `rows`**, la
   balance entière. Ajouter un filtre sans toucher à ce calcul aurait affiché les
   comptes de la classe 4 avec les totaux de tout le dossier — le mensonge que la
   P105 et la P111 ont déjà corrigé ailleurs.

Mesures sur la démonstration (`trialBalance(seedDatabase())`) :

```
32 lignes · classes  1:2  2:4  3:0  4:10  5:1  6:12  7:1  8:2  9:0
totaux de la balance entière : 80 951 571 au débit = 80 951 571 au crédit
```

Deux classes (3 et 9) n'ont aucun mouvement : c'est exactement le cas où un
filtre doit **nommer** le vide au lieu d'afficher « Aucune donnée ».

## Les décisions

1. **La classe est une adresse courte** : `?classe=4`, via `useFiltreUrl` (P104),
   avec un retour propre (`?` disparaît quand on retire le filtre). Un lien de
   douze caractères remplace « clique sur Balance puis sur Classe 4 ».
2. **Les cartes de classe deviennent les filtres.** Elles étaient déjà là, avec
   le bon nombre et le bon libellé : on ne crée pas une seconde rangée de
   pastilles, on rend cliquables celles qui existent (`aria-pressed`, un clic sur
   la classe active la retire). Une carte « Toutes les classes » dit combien de
   comptes sont mouvementés.
3. **Les totaux suivent les lignes affichées.** `totauxBalance(affichees)` : les
   quatre colonnes, la ligne TOTAUX (qui écrit « — CLASSE 4 »), la phrase de
   contrôle et la barre de progression portent tous sur ce qui est montré.
4. **Une classe seule ne s'équilibre pas — et l'écran le dit.** Filtrer la
   classe 4 donne un débit ≠ crédit : ce n'est pas une anomalie. La phrase passe
   du vert « Balance équilibrée » à un gris neutre « Comptes affichés (classe 4) —
   débit …, crédit … : une classe seule ne s'équilibre pas ». Le rouge reste
   réservé au déséquilibre **réel** de la balance entière.
5. **Le vide est nommé** (`videBalance`) : « Aucun compte mouvementé en classe 3 »
   + « 32 compte(s) mouvementé(s) existent hors filtre » + bouton « Retirer le
   filtre ». Une balance sans aucune donnée garde sa phrase générique — il n'y a
   alors rien à filtrer.

## Le périmètre

| Fichier | Geste |
|---|---|
| `src/lib/balanceAdressee.ts` | **nouveau**, pur : `classeDuCompte`, `filtrerBalance`, `totauxBalance`, `videBalance` |
| `src/pages/Accounting.tsx` | `BalanceView` : `?classe=`, cartes cliquables, totaux sur les lignes affichées, vide nommé |
| `src/lib/__tests__/balanceAdressee.test.ts` | **nouveau**, 17 tests |

## Les critères d'acceptation

- [x] `filtrerBalance(rows, "4")` rend les comptes `401`, `4011`, `411` — et rien
      d'autre ; `""` ne filtre rien ; une classe vide rend `[]` (pas tout).
- [x] `classeDuCompte("4011") === "4"`, `classeDuCompte("ABC") === ""`.
- [x] `totauxBalance` des lignes filtrées ≠ totaux de la balance entière
      (mesure : 2 800 000 / 1 200 000 contre 80 951 571 / 80 951 571).
- [x] Sur la démo, la classe 4 isole 10 des 32 comptes, et les totaux affichés
      égalent la somme des lignes affichées.
- [x] `videBalance(42, 0, "5")` nomme la classe et donne le total hors filtre ;
      `videBalance(0, 0, …)` reste `null` (phrase générique conservée).
- [x] L'écran garde : `useFiltreUrl("classe"`, `aria-pressed`, totaux sur
      `affichees`, `title={vide.titre}`, mention « (comptes affichés) ».
- [x] Garde vérifiée **en échec** : `totauxBalance(rows)` + `affichees = rows`
      rétablis → 1 test tombe ; restauré → 17/17.
- [x] Cycle complet vert : `tsc` 0, `vitest` **1122/1122** (110 fichiers), build
      12,14 s / 2 557,17 kB, `check:conflicts` propre, `audit:dead` **0 mort,
      0 interne** (873 exports, 105 de test seul), `audit:aria` **0**.

## Ce que ce lot ne fait pas

- Le tri de la balance reste local (`useState`) : ce n'est pas une navigation,
  et le mettre dans l'URL ferait un historique par clic de colonne.
- Le grand livre (`LedgerView`) garde encore son compte dans un `useState` : il
  n'est pas adressable, c'est le prochain lot.
- Les écrans vides encore muets (item 14 du registre) restent à faire.
