# P167 — Une tâche se rattache à une mission, même après coup

> Reste de la promesse (7), « rattachement tâche → mission *a posteriori* ».

## Le défaut, mesuré

La P127 avait branché le rattachement **à la création** : la modale « Nouvelle
tâche » propose les missions du dossier, `addTask` écrit `missionId`, et la tâche
affiche « · mission « … » ». Les trois tâches de la démonstration en portent une.

| Geste | Ce qui était possible |
|---|---|
| créer une tâche **avec** une mission | oui (P127) |
| rattacher une tâche **existante** à une mission | **non** — aucune action n'écrit `missionId` après `addTask` |
| **détacher** une tâche d'une mission | **non** — sauf supprimer la tâche |
| corriger une tâche rattachée à la mauvaise mission | **non** |

Mesure sur le dossier de démonstration : **3** tâches, **3** avec mission,
**0** trace `AFFECT_TASK_MISSION`. Le champ existait depuis le début, s'écrivait
une fois, et n'était plus jamais relu.

## La règle

> **Une tâche se rattache à une mission, et seulement à la bonne — même après coup.**

- **détacher est toujours permis** : c'est le geste qui répare ;
- une **tâche de cabinet** (`companyId: null`) n'a pas de mission de dossier :
  le refus est nommé, il n'est pas silencieux ;
- une mission d'un **autre dossier** est refusée, et la phrase dit laquelle :
  « La mission « Révision comptable T1 » n'appartient pas au dossier de la tâche. » ;
- une mission **inconnue** ne s'invente pas ;
- le geste est **tracé** (`AFFECT_TASK_MISSION`, entité `Task`, phrase en clair,
  scellé dans la chaîne) et **ne trace rien** quand il ne change rien.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/rattachementTache.ts` | `verifierRattachementTache` (règle pure), `texteRattachement` |
| `src/lib/actions.ts` | `setTaskMission(taskId, missionId \| null)` : refus nommés, audit, idempotence |
| `src/pages/Missions.tsx` | un sélecteur de mission **par tâche** (nommé par sa tâche), absent pour une tâche de cabinet |
| `src/lib/auditLibelles.ts` | `AFFECT_TASK_MISSION` → « Rattachement d'une tâche à une mission » ; entité `Task` → « Tâche » |
| `src/lib/__tests__/rattachementApresCoup.test.ts` (nouveau) | 12 tests |

## Mesures

- `verifierRattachementTache({companyId:"co-demo"}, [M1], null)` → `{ ok: true, missionId: null }` ;
- tâche de cabinet → refus « Une tâche de cabinet n'a pas de mission de dossier… » ;
- mission d'un autre dossier → refus nommant la mission ; mission inconnue →
  « Mission inconnue : m9. » ;
- sur la démonstration : rattachement d'une tâche sans mission → `missionId` écrit
  + **1** trace (`entity: "Task"`, `after: "Tâche rattachée à la mission « Clôture annuelle »"`,
  `hash` présent) ; détachement → `null` + trace « Tâche détachée de sa mission » ;
- mission d'un autre dossier → **0** écriture, **0** trace ; même mission → **0** trace ;
- tâche inconnue → « Tâche inconnue : t-inconnue. ».

## Gardes exécutées en échec

| Injection | Rouges |
|---|---|
| contrôle de dossier retiré de la règle | **2** |
| sélecteur de l'écran débranché (`onChange` vide) | **1** |
| restauration | **12/12** |

## Vérifications

`tsc --noEmit` 0 erreur · `vitest` **1712/1712** (157 fichiers) · `npm run verify`
vert (conflits, `tsc`, trois audits, tests, build 10,20 s / 2 628,72 kB, gzip
746,54) · `audit:dead` **978 exports, 834 vivants, 105 de test seul, 0 inutile,
0 mort** · `audit:aria` **0** · `audit:tables` **0**.

## Reste

- le **dépliage** d'une mission (voir ses tâches depuis la liste des missions)
  n'existe toujours pas : `tachesDeMission` est écrite et testée, mais aucune
  mission ne s'ouvre sur ses tâches ;
- changer le **dossier** d'une tâche ne retire pas sa mission : le refus est
  seulement à la saisie du rattachement ;
- l'audit enregistre l'identifiant de la tâche, pas son ancienne mission : la
  trace dit où l'on va, pas d'où l'on vient ;
- aucune trace n'existe pour les rattachements **antérieurs** à ce lot (les trois
  tâches de démonstration naissent déjà rattachées).
