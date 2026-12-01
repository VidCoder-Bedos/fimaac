# P114 — Un compte a une adresse

## Les défauts, mesurés

`LedgerView` (grand livre, onglet de `Accounting.tsx`) tenait son compte dans un
`useState` initialisé à `accounts[0]?.code`. Deux défauts d'un coup :

1. **l'écran d'arrivée était vide.** Sur la démonstration, le premier compte du
   plan est `1011` — un compte **sans mouvement**. Le grand livre s'ouvrait donc
   sur « Aucun mouvement », phrase qui ne distingue pas « ce compte est calme »
   de « vous n'avez rien choisi » ;
2. **le compte n'était pas une adresse.** Impossible d'envoyer « le grand livre du
   401 » à un collègue, alors que la balance (P113) et les filtres (P104) savent
   déjà le faire.

Mesure sur la démonstration :

```
990 comptes imputables · premier code 1011 → 0 mouvement · défaut après lot : 1013 → 1 mouvement
32 comptes mouvementés · 1 135 tests au total après ce lot
```

## Les décisions

1. **Le compte vit dans l'adresse** : `?compte=401`, via `useFiltreUrl` (P104),
   qui valide le compte contre les comptes réels et retire le paramètre quand on
   revient à l'arrivée. L'écran affiche l'adresse du compte courant dans son
   sous-titre : ce qui est adressable se dit.
2. **On ouvre sur un compte mouvementé**, pas sur le premier du plan
   (`compteParDefaut`) : le premier compte **du plan** qui a un mouvement, sinon
   le premier du plan, sinon aucun. L'ordre du plan est respecté — c'est un
   critère de stabilité de l'affichage, pas l'ordre des mouvementés.
3. **Trois vides, trois phrases** (`videGrandLivre`) : « Aucun compte choisi »
   (le geste, avec la forme d'adresse `?compte=401`), « Le plan de comptes de ce
   dossier est vide » (la cause), « Le compte 1011 n'a aucun mouvement » (le
   constat, et les brouillons sont explicitement hors du compte).
4. **Le total dit combien de mouvements il additionne** : « Totaux (N mouvement(s)) ».

## Le périmètre

| Fichier | Geste |
|---|---|
| `src/lib/grandLivreAdresse.ts` | **nouveau**, pur : `compteParDefaut`, `videGrandLivre` |
| `src/pages/Accounting.tsx` | `LedgerView` : `?compte=`, arrivée sur compte mouvementé, vide nommé, adresse dite |
| `src/lib/__tests__/grandLivreAdresse.test.ts` | **nouveau**, 13 tests |

## Les critères d'acceptation

- [x] Le défaut d'avant est mesuré : `codes[0] === "1011"` **et** `ledgerForAccount(…, "1011")` est vide.
- [x] `compteParDefaut` rend `1013` sur la démo, et ce compte a au moins un mouvement.
- [x] Sans aucun mouvement, le défaut retombe sur le premier compte du plan ; plan vide → `""`.
- [x] L'ordre du plan est respecté (`["1011","401","601"]` + mouvementés `{601,401}` → `401`).
- [x] `videGrandLivre("", 0, 990)` nomme le geste et l'adresse, pas le constat.
- [x] `videGrandLivre("", 0, 0)` nomme le plan vide ; `videGrandLivre("1011", 0, 990)` nomme le compte ; des lignes → `null`.
- [x] L'écran garde : `useFiltreUrl("compte"`, `compteParDefaut(codes, mouvementes)`, `title={vide?.titre}`, mention `adresse ?compte=`.
- [x] Garde vérifiée **en échec** : `useState(accounts[0]?.code)` et `vide = null` rétablis → 2 tests tombent ; restauré → 13/13.
- [x] Cycle complet vert : `tsc` 0, `vitest` **1135/1135** (111 fichiers), build 13,90 s / 2 558,09 kB, `check:conflicts` propre, `audit:dead` **0 mort, 0 interne** (875 exports, 105 de test seul), `audit:aria` **0**.

## Ce que ce lot ne fait pas

- Le tri du grand livre n'existe pas (l'ordre est celui des écritures) : ce n'est
  pas demandé, et l'ajouter sans adresse ferait un second état non partageable.
- La balance n'offre pas encore de lien « voir le grand livre de ce compte » : le
  double-clic ouvre la fiche de compte (`AccountInquiry`). Le prochain lot peut
  relier les deux puisque l'adresse existe maintenant.
- Les écrans vides encore muets (item 14 du registre) restent à faire.
