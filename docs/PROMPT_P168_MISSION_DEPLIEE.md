# P168 — Une mission s'ouvre sur ses tâches

> Reste de la promesse (7), second volet : « le dépliage ».

## Le défaut, mesuré

La carte d'une mission affichait le **compte** de ses tâches :

```tsx
… {tachesDeMission(tasks, m.id).length} tâche(s)
```

`tachesDeMission` existait depuis la P127 — et n'était lue **que** pour ce
nombre. Pour savoir *lesquelles*, il fallait descendre dans la liste des tâches
et recouper à la main, ligne par ligne, le nom de la mission.

| Ce que la carte disait | Ce qu'elle ne permettait pas |
|---|---|
| « 1 tâche(s) » | voir la tâche |
| sa progression (`40 %`) | savoir si cette progression correspond à une tâche faite |
| son dossier, son type, son échéance | aller aux tâches de cette mission |

Mesure sur la démonstration : **3** missions, **3** tâches, **1** tâche par
mission — chaque carte affichait « 1 tâche(s) », aucune ne s'ouvrait.

## La règle

> **Une mission s'ouvre sur ses tâches, et dit ce qu'elles sont.**

- un **bouton** par mission : `aria-expanded`, `aria-controls` vers la liste, et
  un libellé qui porte le résumé (« Voir les tâches de cette mission (2 tâches ·
  1 terminée · 1 à faire) »), puis « Masquer » une fois ouverte ;
- **une seule mission ouverte** à la fois : c'est un dépliage, pas un accordéon
  sans fin ;
- la liste n'existe **pas** dans le DOM tant qu'elle est repliée ;
- chaque tâche montre son état (fait / à faire, barrée si faite), son titre et
  son **échéance** ;
- une mission **sans tâche** ne cache pas ce vide derrière un bouton : elle écrit
  « Aucune tâche rattachée — une tâche se rattache depuis la liste des tâches. » ;
- le résumé parle **français** : « 1 tâche, à faire », « 1 tâche, terminée »,
  « 3 tâches · 2 terminées · 1 à faire » — jamais « 0 terminée » ni
  « 0 à faire ».

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/rattachementTache.ts` | `resumeTachesDeMission` (totales, faites, phrase) |
| `src/pages/Missions.tsx` | bouton de dépliage par mission, liste des tâches, état `missionOuverte` |
| `src/lib/__tests__/missionDepliage.test.ts` (nouveau) | 5 tests |
| `src/lib/__tests__/rattachementTache.test.ts` | garde P127 recalée (le compte passe par le résumé) |

## Mesures

- `resumeTachesDeMission([])` → `{ totales: 0, faites: 0, phrase: "Aucune tâche rattachée" }` ;
- `1` tâche à faire → « 1 tâche, à faire » ; faite → « 1 tâche, terminée » ;
- `2` dont 1 faite → « 2 tâches · 1 terminée · 1 à faire » ; `3` dont 2 faites →
  « 3 tâches · 2 terminées · 1 à faire » ;
- tout fait → « 2 tâches · 2 terminées » (pas de « 0 à faire ») ; rien de fait →
  « 3 tâches · 3 à faire » (pas de « 0 terminée ») ;
- démonstration : **3** missions, **1** tâche chacune ; la somme des tâches
  rattachées par mission vaut exactement le nombre de tâches portant une mission.

## Gardes exécutées en échec

| Injection | Rouges |
|---|---|
| `if (faites > 0)` rendu toujours vrai (« 0 terminée ») | **1** |
| liste rendue même repliée (`{ouverte && (` → `{false && (`) | **1** |
| restauration | **5/5** |

## Vérifications

`tsc --noEmit` 0 erreur · `vitest` **1717/1717** (158 fichiers) · `npm run verify`
vert (conflits, `tsc`, trois audits, tests, build 9,67 s / 2 630,17 kB, gzip
746,95) · `audit:dead` **979 exports, 835 vivants, 105 de test seul, 0 inutile,
0 mort** · `audit:aria` **0** · `audit:tables` **0**.

## Reste

- le dépliage montre les tâches, mais **n'agit** pas dessus : on ne coche pas une
  tâche depuis la mission, il faut remonter dans la liste ;
- la **progression** de la mission (`progress`) reste saisie à la main : elle
  n'est pas recalculée à partir des tâches faites, et peut donc les contredire ;
- une mission ouverte le reste jusqu'au clic suivant ou au changement d'écran :
  la position n'est pas mémorisée (contrairement aux onglets, P165) ;
- rien ne dit **combien** de tâches d'une mission sont en retard (échéance
  dépassée), ni ne les met en avant.
