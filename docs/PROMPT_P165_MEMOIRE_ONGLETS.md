# P165 — La mémoire d'un groupe d'onglets survit au changement d'écran

> Reste de la promesse (6), « mémoire d'onglets volatile » (P108).

## Le défaut, mesuré

La P108 avait donné aux groupes d'onglets une mémoire : cliquer « Notes
annexes » dans le groupe *Liasse*, sortir de l'écran, revenir, et le groupe
rouvrait l'onglet où l'on travaillait au lieu du premier.

Sauf que cette mémoire vivait dans un `useState` :

```ts
const [memoire, setMemoire] = useState<Record<string, string>>({});
```

| Geste | Ce qui se passait |
|---|---|
| ouvrir « Notes annexes » (groupe *Liasse*) | mémoire `{ liasse: "notes" }` |
| passer à un autre écran | **le composant est démonté** |
| revenir sur la Liasse | mémoire `{}` → le groupe rouvre « Génération » |

Mesure : avec une mémoire vide, `ongletCible(GROUPES, "liasse", "balance", {})`
rend **`generation`** — le clic économisé par la P108 était reperdu dès qu'on
quittait l'écran, et à chaque rechargement de page.

Second défaut, plus discret : un onglet ouvert par **l'URL** (lien profond,
palette ⌘K) n'entrait jamais dans la mémoire, puisque seul un clic y passait.

## La règle

> **La mémoire d'un groupe est une préférence de session : elle survit à
> l'écran et au rechargement, pas à la fermeture du navigateur.**

- la mémoire s'écrit dans **`sessionStorage`** — jamais dans l'URL (l'onglet
  actif, lui, reste une adresse, règle P77), jamais dans `localStorage` (une
  préférence de navigation n'a pas à survivre à la session) ;
- la **clé** est déduite des groupes de l'écran (`fimaac_onglets_compta|liasse`) :
  deux écrans aux mêmes groupes partagent leur mémoire, un écran qui change de
  groupes n'hérite pas d'onglets qui ne le concernent plus ;
- ce qui n'est pas lisible est **ignoré**, pas deviné : JSON cassé, tableau,
  nombre, valeur non textuelle, clé de prototype → mémoire vide ou entrée
  écartée ;
- un stockage qui **refuse** d'écrire (quota, navigation privée) ne casse pas
  l'écran : l'onglet change, seule la mémoire est perdue ;
- l'onglet ouvert par l'URL entre aussi dans la mémoire.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/memoireOnglets.ts` (nouveau) | `cleMemoireOnglets`, `lireMemoireOnglets`, `ecrireMemoireOnglets` (stockage injectable) |
| `src/components/ui.tsx` | `GroupedTabs` relit la mémoire au montage, la réécrit au clic et à l'ouverture par URL |
| `src/lib/__tests__/memoireOnglets.test.ts` (nouveau) | 8 tests, dont le défaut d'hier mesuré |
| `src/lib/__tests__/ongletsGroupes.test.ts` | garde P108 recalée (`memoriser(groups, id, memoire)`) |

## Mesures

- clé : `fimaac_onglets_compta|liasse` ; deux écrans différents → deux clés ;
- session 1 : on travaille dans `notes` → stockage `{ liasse: "notes" }` ;
- session 2 (écran remonté, onglet actif revenu au journal) :
  `ongletCible(GROUPES, "liasse", "journal", memoire)` → **`notes`** ; le groupe
  *Comptabilité*, jamais visité, reste sur `journal` ;
- un onglet mémorisé qui n'existe plus (`supprime`) → **premier du groupe** ;
- six formes illisibles (`absent`, `vide`, `{pas du json`, `[1,2,3]`, `42`,
  `null`) → **`{}`** dans les six cas ;
- `{ compta: "balance", liasse: 3, autre: "", chose: null }` → **`{ compta: "balance" }`** ;
- stockage qui lève à l'écriture → `false`, à la lecture → `{}`, stockage absent
  → l'écran fonctionne.

## Gardes exécutées en échec

| Injection | Rouges |
|---|---|
| écran remis sur `useState({})` et écriture retirée · stockage passé sur `localStorage` | **1** |
| lecture rendant le JSON brut sans filtrage | **1** |
| restauration | **8/8** (et **20/20** avec les gardes P108) |

## Vérifications

`tsc --noEmit` 0 erreur · `vitest` **1693/1693** (155 fichiers) · `npm run verify`
vert (conflits, `tsc`, trois audits, tests, build 9,24 s / 2 625,99 kB, gzip
745,77) · `audit:dead` **975 exports, 831 vivants, 105 de test seul, 0 inutile,
0 mort** · `audit:aria` **0** · `audit:tables` **0**.

## Reste

- la mémoire est **par onglet de navigateur** : un lien profond partagé ne porte
  que l'onglet actif, pas les préférences de sous-niveau ;
- aucune **purge** : une clé d'écran qui disparaît du produit laisse son entrée
  dans le stockage de session (bornée par la vie de l'onglet) ;
- `useEffect` réécrit la mémoire à chaque changement de `groups` (tableau
  recréé à chaque rendu) : sans effet visible, mais c'est un rendu de plus par
  cycle ;
- le comportement du composant reste vérifié par **garde de source** : sans
  jsdom dans ce dépôt, aucun test ne monte réellement `GroupedTabs`.
