# P127 — Une tâche se rattache à une mission, et seulement à la bonne

> Première promesse **fonctionnelle** refermée depuis longtemps : le modèle
> portait `Task.missionId` depuis l'origine, et rien ne l'écrivait jamais.

## Le défaut, mesuré

Dans « Missions & tâches » :

- la modale « Nouvelle tâche » ne proposait **aucune mission** ;
- `addTask` écrivait `missionId: null` **en dur** ;
- une carte de mission ne pouvait donc jamais dire combien de tâches elle porte,
  et une ligne de tâche ne pouvait jamais dire d'où elle vient.

Le champ existait dans le type, la promesse était tenue sur le papier seulement.

## Les règles de ce lot

1. **Une tâche ne se rattache qu'à une mission de son dossier.** Une mission
   porte toujours un client : proposer les missions de tous les clients
   permettrait de rattacher une tâche de A à une mission de B — un mensonge
   silencieux dans le dossier du client.
2. **Changer de dossier efface le rattachement** au lieu de le laisser pointer
   vers une mission devenue incompatible.
3. **Une tâche de cabinet n'a aucune mission** : la liste est vide et le champ
   désactivé, avec la phrase qui dit pourquoi.
4. **Le rattachement se voit** : la carte de mission compte ses tâches, la ligne
   de tâche nomme sa mission.

## Livré

- `src/lib/rattachementTache.ts` (nouveau, pur) — `missionsDuDossier`,
  `missionCompatible`, `missionDeTache`, `tachesDeMission`.
- `src/lib/actions.ts` — `addTask(..., missionId = null)` écrit le rattachement
  au lieu de `null` en dur (paramètre optionnel : aucun appelant cassé).
- `src/pages/Missions.tsx` — champ « Mission (optionnel) » filtré par dossier,
  désactivé sans dossier, remis à zéro au changement de dossier, `hint` qui
  explique les deux cas ; carte de mission : « N tâche(s) » ; ligne de tâche :
  « · mission « … » ».
- `src/lib/__tests__/rattachementTache.test.ts` — 14 tests.

## Mesures

- `missionsDuDossier(missions, "cli-1") → ["m1","m3"]`, `("cli-2") → ["m2"]`,
  `("") → []`.
- `missionCompatible("m2", missions, "cli-1") → null` — mission d'un autre client
  refusée ; `("m-inconnue")`, `("")`, dossier `""` → `null` ; `("m1") → "m1"`.
- `missionDeTache(null) → null`, mission disparue → `null`, `("m3") → titre`.
- `tachesDeMission(..., "m1") → ["t1","t3"]`, `("") → []`.
- Garde vérifiée **en échec** : la règle de compatibilité neutralisée, le `select`
  laissé actif sans dossier et le bouton « Créer » n'appelant plus la règle →
  **3 tests** tombent ; restauré → 14/14.

## Cycle

`tsc` 0 · `vitest` **1305/1305** (123 fichiers, 14 nouveaux) · build 12,81 s /
2 578,18 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne**
(907 exports, 105 de test seul) · `audit:aria` **0** (239 contrôles — le nouveau
`select` a son nom, 293 boutons).

## Reste

- Les tâches **déjà** créées restent sans mission (`missionId: null`) : rien ne
  permet de les rattacher après coup depuis la liste (le geste existe à la
  création seulement).
- Pas de filtre « tâches d'une mission » : la carte compte, elle ne déplie pas.
