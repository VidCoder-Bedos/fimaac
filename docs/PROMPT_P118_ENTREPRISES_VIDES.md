# P118 — Trois vides d'Entreprises qui ne disent pas la même chose

Troisième lot de l'item 14 du registre, sur l'écran `Entreprises clientes`.

## Les défauts, mesurés

```
liste  : {list.length === 0} → "Aucune entreprise" / "Ajoutez votre première entreprise cliente."
fiche  : {!company}          → "Entreprise introuvable"            (rien d'autre)
fiche  : {!canAccessCompany} → "Accès non autorisé" + une raison   (aucun retour)
```

La liste avait **une** phrase pour deux situations, et la première est le défaut
corrigé en P105 puis en P111, resté ici : taper `zzz` dans la recherche affichait
« Aucune entreprise — Ajoutez votre première entreprise cliente. » alors que le
portefeuille en contenait **deux**. Le sous-titre disait même « 0 client(s) du
portefeuille ». Faux deux fois : il y a des entreprises, et le geste proposé
(créer) n'est pas celui qui manque (effacer la recherche).

Les deux fiches muettes n'offraient aucun chemin de retour : l'utilisateur qui
suit un lien tronqué restait sur un écran sans issue.

Mesures sur la démo : `org-cabinet-demo` → **2** dossiers (donc une recherche
`zzz` doit les citer) ; `co-fantome` n'existe pas (cas du lien recopié).

## Les décisions

1. **Trois vides, trois phrases** (`raisonListeEntreprises`, `raisonFicheEntreprise`).
   Chaque phrase nomme **la cause** et **le geste qui la répare**.
2. **La recherche est citée telle quelle** : « Aucune entreprise ne correspond à
   « zzz » » — c'est ce que l'utilisateur a tapé, pas une catégorie abstraite
   (même règle que P104/P105). Le total hors recherche est donné, et le bouton
   est **« Effacer la recherche »**, pas « Nouvelle entreprise ».
3. **Le geste suit la cause.** Portefeuille vide → bouton « Nouvelle
   entreprise » ; recherche sans résultat → bouton « Effacer la recherche » ;
   fiche introuvable ou hors périmètre → bouton **« Retour au portefeuille »**.
4. **Le compteur dit « N sur M »** quand une recherche est active, au lieu de
   faire croire que le portefeuille a rétréci.
5. **La fiche hors périmètre ne nie pas l'existence du dossier** : « Cette
   entreprise existe, mais elle n'est pas rattachée à votre cabinet » — c'est
   l'accès qui manque, pas le dossier.

## Le périmètre

| Fichier | Geste |
|---|---|
| `src/lib/videEntreprises.ts` | **nouveau**, pur : `raisonListeEntreprises`, `raisonFicheEntreprise` |
| `src/pages/Companies.tsx` | liste pilotée par la raison (geste selon la cause), deux fiches avec retour, compteur « N sur M » |
| `src/lib/__tests__/videEntreprises.test.ts` | **nouveau**, 13 tests |

## Les critères d'acceptation

- [x] `raisonListeEntreprises(2, 0, "zzz")` → titre citant « zzz », description
      « 2 entreprise(s) existent », `reinitialiser: true`, **pas** « Ajoutez votre
      première ».
- [x] `raisonListeEntreprises(0, 0, "")` → « Aucune entreprise » + création,
      `reinitialiser: false`.
- [x] Une recherche faite d'espaces ne produit pas « « » » : « Aucune entreprise
      affichée ».
- [x] Des résultats → `null`.
- [x] Fiche introuvable : deux causes possibles nommées (supprimé / recopié),
      `retour: true` ; fiche hors périmètre : « existe » + « rattachée à votre
      cabinet », `retour: true` ; titres distincts.
- [x] L'écran garde : `raisonListeEntreprises(portefeuille.length, list.length, q)`,
      `title={videListe?.titre`, `videListe?.reinitialiser ?`,
      `onClick={() => setQ("")}`, les deux `raisonFicheEntreprise(…)`, les deux
      `navigate("/app/entreprises")`, le compteur « N sur M ».
- [x] Garde vérifiée **en échec** : l'ancienne phrase fixe rétablie → 1 test
      tombe ; restauré → 13/13.
- [x] Cycle complet vert : `tsc` 0, `vitest` **1188/1188** (115 fichiers), build
      12,63 s / 2 564,05 kB, `check:conflicts` propre, `audit:dead` **0 mort,
      0 interne** (885 exports, 105 de test seul), `audit:aria` **0**
      (236 contrôles, 285 boutons).

## Ce que ce lot ne fait pas

- La recherche reste une **frappe**, pas une adresse (`?q=`) : c'est la même
  limite assumée depuis P104, et l'écrire dans l'URL demanderait de décider ce
  qu'un lien de recherche partagé contient.
- Item 14 encore ouvert : `Documents` (2), `Portal` (8), `AdminPages` (2),
  `AIAssistant` (1), `StatementsWorkshop` (1), `ConformityWorkshop` (2).
