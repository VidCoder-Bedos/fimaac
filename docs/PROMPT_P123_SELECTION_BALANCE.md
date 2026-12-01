# P123 — La balance se coche, et un lot qui ne modifie rien emporte

La promesse ouverte depuis P96/P97 : « la sélection reste à faire dans les autres
tableaux ». La balance était le dernier grand tableau sans elle.

## Le défaut, mesuré

```
journal (P96)  : case par ligne, en-tête à trois états, barre de résumé, lot
balance (avant) : rien — exporter « la balance de ces cinq comptes » demandait
                  cinq allers-retours par la fiche de compte (AccountInquiry)
```

Deuxième défaut, propre aux tableaux **lisibles** : une sélection qui serait
partiellement filtrée hors de la vue ne disait rien. La barre d'un tableau à
statuts (journal) traite des lignes qu'on peut relire ; la balance, elle, exporte
un fichier que personne ne relira avant de l'envoyer.

## Les décisions

1. **On coche ce qu'on voit** : `etatPage` sur les codes **affichés** (filtre de
   classe inclus), `basculer` / `basculerPage`, Échap efface — exactement les
   fonctions du journal (P96), aucune seconde implémentation.
2. **Filtrer ne coche ni ne décoche rien** (règle P96 conservée) : la sélection
   survit au changement de classe, mais la barre annonce « 3 comptes cochés · 1
   affiché(s) seulement » et les totaux affichés sont ceux de **ce qui part**.
3. **Le seul lot honnête sur une balance est un export.** Aucun bouton
   « valider » / « rejeter » : une ligne de balance n'a pas d'état à changer. La
   barre propose « Exporter la sélection » (désactivé quand rien n'est affiché) et
   « Effacer ».
4. **Le CSV suit la convention du dépôt** : séparateur `;`, chaque cellule entre
   guillemets (donc échappée en `""`), BOM à l'écriture — le même format que les
   exports de balance âgée et d'échéancier. Une sélection vide produirait un
   fichier d'en-tête seul : le bouton est désactivé avant.
5. **Les lignes cochées se voient** : fond indigo léger sur la ligne, comme la
   sélection du journal.

## Le périmètre

| Fichier | Geste |
|---|---|
| `src/lib/selectionBalance.ts` | **nouveau**, pur : `resumeSelectionBalance` (deux comptages + quatre totaux), `csvBalance` |
| `src/pages/Accounting.tsx` | `BalanceView` : cases, en-tête à trois états, Échap, barre de sélection, export CSV via `telechargerCsv` |
| `src/lib/__tests__/selectionBalance.test.ts` | **nouveau**, 15 tests |

## Les critères d'acceptation

- [x] Trois comptes cochés et affichés → `{total: 3, affiches: 3, debit: 1 100 000,
      credit: 2 000 000, …}`.
- [x] Cocher trois comptes puis filtrer sur la classe 6 → `total: 3`, `affiches: 1`,
      totaux = ceux du seul compte affiché (300 000).
- [x] Sélection entièrement hors vue → `affiches: 0`, totaux nuls, pas d'export.
- [x] Aucune sélection → quatre zéros, sans erreur.
- [x] Les règles de sélection sont **celles du journal** : `basculer`,
      `basculerPage`, `etatPage`, `selectionnables` (test croisé).
- [x] CSV : en-tête exact (`"Compte";"Libellé";"Débit";"Crédit";"Solde
      débiteur";"Solde créditeur"`), une ligne par compte dans l'ordre reçu,
      guillemets échappés (`""divers""`), liste vide → en-tête seul.
- [x] Démo : exporter la classe 4 produit `n + 1` lignes pour `1` en-tête, et les
      totaux du résumé égalent la somme des lignes affichées.
- [x] L'écran garde : `etatPage(sel, codesAffiches)`, les deux `aria-label`, la
      case indéterminée, `Escape`, `ordered.filter((r) => sel.has(r.code))`,
      `csvBalance(lignes)`, `disabled={resumeSel.affiches === 0}`, la phrase
      « affiché(s) seulement ».
- [x] Garde vérifiée **en échec** : export de `ordered` entier et résumé factice
      rétablis → 2 tests tombent ; restauré → 15/15.
- [x] Cycle complet vert : `tsc` 0, `vitest` **1261/1261** (120 fichiers), build
      13,59 s / 2 574,57 kB, `check:conflicts` propre, `audit:dead` **0 mort,
      0 interne** (900 exports, 105 de test seul), `audit:aria` **0**
      (238 contrôles, 293 boutons).

## Ce que ce lot ne fait pas

- Pas de sélection publiée pour la palette (P97) sur la balance : une palette ne
  sait pas quoi faire d'un lot de comptes (il n'y a pas d'action), et publier une
  sélection sans commande ne servirait qu'à afficher un compteur.
- Le grand livre garde son compte unique (`?compte=`, P114) : une sélection y
  aurait le même problème d'action — c'est un sujet pour le jour où un geste
  multi-comptes existera (lettrage de masse, par exemple).
