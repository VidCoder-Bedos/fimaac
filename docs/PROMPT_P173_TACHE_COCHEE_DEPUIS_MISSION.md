# P173 — Une tâche se termine là où la mission la montre, et ce geste laisse une trace

> Reste laissé par la P168 : « pas d'action sur une tâche depuis la mission ».
> Reste voisin, constaté en mesurant : `setTaskStatus` n'écrivait **aucune** trace.

## Le défaut, mesuré

Depuis la P168, une mission s'ouvre sur ses tâches ; depuis la P171, chaque tâche
y porte son échéance et son retard. Mais la liste dépliée est **muette** : on y
lit une tâche, on ne peut pas la terminer. Il faut la retrouver dans la colonne
« Tâches » — et c'est le seul geste que la démonstration réclame : les **trois**
tâches du dossier sont échues et aucune n'est terminée.

Mesure du geste lui-même, sur la démonstration :

```
setTaskStatus(t.id, "done")  → retour : undefined
statut écrit                 → done
traces d'audit ajoutées      → 0
setTaskStatus("inexistante") → 0 trace, aucune erreur, rien ne le signale
```

Trois défauts d'un seul geste :

1. **aucune trace** : le journal d'audit — qui chaîne, en français, tous les
   autres gestes (P162) — ne sait pas qu'une tâche a été terminée, ni par qui ;
2. **aucun refus** : une tâche inconnue est avalée en silence, un statut hors
   des trois valeurs serait écrit tel quel ;
3. **l'avant n'est pas dit** : rien ne distingue « à faire → terminée » de
   « terminée → terminée ».

## La règle

> **Une tâche se termine là où la mission la montre — et un statut qui change
> laisse une trace qui dit l'avant et l'après.**

- le dépliage d'une mission porte la **même coche** que la liste des tâches ;
- `setTaskStatus` refuse nommément une tâche inconnue et un statut inconnu ;
- un statut **identique** ne trace rien (geste nul, comme la P170) ;
- un statut qui change trace `TASK_STATUS` sur `Task`, en français :
  « Tâche « Rapprochement bancaire janvier » : à faire → terminée. » ;
- cocher une tâche ne touche **pas** la progression déclarée de la mission : la
  P169 nomme l'écart, la P170 le résout d'un geste humain — la coche le
  **déplace**, elle ne le corrige pas ;
- la coche dit où elle mène : `aria-label` « Marquer « … » comme terminée » /
  « … comme à faire ».

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/statutTache.ts` | `TASK_STATUS_LABELS`, `estStatutTache`, `basculerStatut`, `phraseStatutTache` |
| `src/lib/actions.ts` | `setTaskStatus` → `ActionIssue`, refus nommés, trace `TASK_STATUS` |
| `src/lib/auditLibelles.ts` | `TASK_STATUS` + entité `Task` en français |
| `src/pages/Missions.tsx` | coche dans le dépliage, libellé accessible |
| `src/lib/__tests__/statutTache.test.ts` | tests du geste et de la trace |

## Mesures attendues

| Cas | Attendu |
|---|---|
| cocher depuis la mission | statut `done`, **1** trace `TASK_STATUS` « à faire → terminée » |
| décocher | « terminée → à faire », **1** trace |
| même statut | **0** trace, `ok: true` |
| tâche inconnue | refus nommé, **0** trace, rien d'écrit |
| statut inconnu | refus nommé, statut intact |
| progression déclarée | **inchangée** ; le résumé des tâches et l'écart se déplacent |

## Gardes à exécuter en échec avant d'être vertes

- trace retirée de `setTaskStatus` → rouges sur « 1 trace » ;
- coche débranchée du dépliage → rouge sur la garde de source ;
- refus de la tâche inconnue retiré → rouge sur le refus.
