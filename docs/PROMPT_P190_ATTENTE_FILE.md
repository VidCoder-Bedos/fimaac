# P190 — Un test n'attend pas au hasard : il attend la file

> Dette de test révélée par la P189 : `verify` a échoué en CI, puis est passé à
> la relance, sans qu'une ligne de code change.

## Le défaut, mesuré

La file de mutations du magasin est **asynchrone** :

```ts
export function mutate(fn: (s: DBState) => void): void {
  chain = chain.then(() => { … fn(next); state = next; … });
}
```

Les tests s'en accommodaient en dormant :

```ts
const sleep = (ms = 150) => new Promise((r) => setTimeout(r, ms));
await sleep();            // « ça devrait suffire »
```

Mesures d'avant ce lot :

| Constat | Valeur |
|---|---|
| attentes par délai dans les tests | **67** (dans 49 fichiers) |
| délais utilisés | 0, 20, 30, 80, 100, 120, 150, 180 ms |
| durée des tests (vitest) | **67,84 s** |
| échec CI de la P189 | `verify` rouge en 1m39s, vert à la relance en 1m11s |

Un test qui échoue au hasard n'apprend rien ; un test qui dort 150 ms pour être
sûr paie 67 fois, et reste faux sur un runner plus lent que 150 ms.

## La règle

> **Un test n'attend pas au hasard : il attend la file.**

- `attendreMutations()` (magasin) rend la file observable : tout ce qui était en
  attente au moment de l'appel est appliqué au retour ;
- les 49 fichiers de test passent par lui — même nom (`sleep`, `flush`, `pause`,
  `vider`) pour que les diffs restent lisibles, mais le corps attend la file ;
- une garde statique refuse la réapparition du pari : **aucun** `setTimeout` dans
  les tests, et toute attente nommée doit appeler `attendreMutations()` ;
- le plafond d'exports de test seul n'est plus un nombre posé à la main : il vaut
  **98 + le nombre de règles nommées** (le seul chemin pour le dépasser est de
  justifier une règle dans `REGLES_NOMMEES`).

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/store.ts` | `attendreMutations()` |
| 49 fichiers de `src/lib/__tests__` | les attentes passent par la file |
| `src/lib/__tests__/attenteFile.test.ts` | 6 tests (3 de comportement, 3 de garde statique) |
| `src/lib/__tests__/exportsMorts.test.ts` | règle nommée + plafond dérivé |

## Mesures attendues

| Cas | Avant | Après |
|---|---|---|
| mutation appliquée au retour de l'attente | à la grâce d'un délai | garanti |
| deux mutations en file, un seul `await` | — | les deux appliquées |
| mutation qui échoue | file bloquée ? | la suivante passe quand même |
| attentes par délai dans les tests | **67** | **0** |
| durée des tests | **67,84 s** | **19,42 s** |

## Gardes

- `attendreMutations` rendu immédiat (`Promise.resolve()`) → **2 rouges** ;
- un `setTimeout` réintroduit dans `pays.test.ts` → **3 rouges** ;
- restauré → 6/6.
