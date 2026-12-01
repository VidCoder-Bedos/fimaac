# P112 — L'adresse fait foi (PR à venir)

## Le défaut, mesuré

Les trois hooks d'adresse du projet — `useOngletUrl` (P82), `useFiltreUrl` (P104),
`useDossierUrl` (P103) — suivent tous le même dessin :

```ts
const [onglet, setOnglet] = useState(() => lireOnglet(recherche, valides, defaut));
// … plus jamais relu
return [onglet, choisirOnglet];
```

L'adresse n'est donc lue **qu'au montage**. Tant qu'on ne clique que dans
l'écran, tout va bien : le clic écrit l'état local *et* l'URL, les deux restent
d'accord. Mais une adresse peut changer **sans remonter le composant** :

1. **la palette ⌘K** écrit `?onglet=…` vers un écran qui est parfois déjà affiché
   (la palette part de l'écran où l'on est, P95) — même route, autre recherche :
   React ne remonte rien, l'état local reste sur l'onglet précédent, et le lien
   profond ne fait **rien** ;
2. le **bouton Retour** du navigateur ramène une adresse antérieure ;
3. un **lien collé** dans la barre d'adresse change la recherche sans changer la
   route.

C'est le même défaut que la P111 vient de corriger côté phrase (« ce qui est
affiché doit dire ce qui est vrai »), mais côté état : **ce qui est affiché doit
dire ce que dit l'adresse**.

## Les décisions

1. **L'état local n'est qu'une avance au moment du clic.** Ce qui est rendu à
   l'écran est toujours relu dans la chaîne de recherche, à chaque rendu. Une
   seule règle, écrite une fois (`src/lib/adresseVivante.ts`), et les trois hooks
   y passent.
2. **Pas d'effet, pas de boucle.** On ne synchronise pas l'état par un
   `useEffect` : la valeur affichée est **dérivée** (`const onglet =
   ongletAffiche(ongletChoisi, …)`). Aucun rendu supplémentaire, aucun risque de
   ping-pong entre l'état et l'URL.
3. **L'identité est préservée quand rien ne change.** `dossierAffiche` rend
   l'**objet courant** si l'adresse dit la même chose : les `useMemo` des écrans
   (filtres, totaux) ne se réveillent pas à chaque rendu.
4. **Une valeur inconnue retombe sur le défaut**, pas sur l'état local :
   `?onglet=invente` affiche le premier onglet, comme avant.

## Le périmètre

| Fichier | Geste |
|---|---|
| `src/lib/adresseVivante.ts` | **nouveau**, pur : `ongletAffiche`, `valeurAffichee`, `dossierAffiche` |
| `src/lib/useOngletUrl.ts` | les trois hooks nomment leur état `…Choisi` et rendent la valeur relue |
| `src/lib/__tests__/adresseVivante.test.ts` | **nouveau**, 14 tests |

## Les critères d'acceptation

- [x] Un lien vers `?onglet=balance` sur un écran déjà monté sur `entries`
      affiche la balance.
- [x] Le retour du navigateur ramène l'onglet antérieur, et l'URL vide ramène le
      défaut.
- [x] Un `?statut=` posé sur un écran déjà affiché change le filtre.
- [x] Un `?dossier=` posé sur un écran déjà affiché ouvre le dossier.
- [x] Une valeur inconnue (`?onglet=invente`) retombe sur le défaut.
- [x] Quand l'adresse et l'état concordent, l'objet de dossier garde son
      **identité**.
- [x] Les trois hooks écrivent toujours l'adresse (`ecrireOnglet`,
      `ecrireValeur`, `ecrireDossier` : aucune régression de P77/P103/P104).
- [x] Garde vérifiée **en échec** : `const onglet = ongletChoisi` rétabli → 1 test
      tombe ; restauré → 14/14.
- [x] Cycle complet vert : `tsc` 0, `vitest` **1105/1105** (109 fichiers), build
      12,61 s / 2 554,77 kB, `check:conflicts` propre, `audit:dead` **0 mort,
      0 interne** (868 exports, 103 de test seul), `audit:aria` **0**.

## Ce que ce lot ne fait pas

- Les écrans qui gardent un état local **hors** des trois hooks (la balance de
  `Accounting.tsx`, par exemple) ne bougent pas ici : c'est le prochain lot.
- Aucun test de rendu React : le projet n'a pas jsdom. La règle est donc une
  fonction pure, et les hooks sont gardés par lecture du source — comme en P111.
