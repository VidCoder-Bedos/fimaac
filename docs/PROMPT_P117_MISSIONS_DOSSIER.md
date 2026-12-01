# P117 — Missions : deux vides qui nomment, des lignes qui portent leur dossier

Deuxième lot de l'item 14 du registre (« écrans vides encore muets »), sur
`Missions & tâches`.

## Les défauts, mesurés

```
{vide} → <EmptyState title="Aucune mission" />        (rien d'autre)
{vide} → <EmptyState title="Aucune tâche" />          (rien d'autre)
ligne mission → {c?.name} · {m.type} · {date}
ligne tâche   → {c?.name} · {date}
modale tâche  → addTask(null, title, priority, dueDate)
```

1. **Deux vides à deux mots.** Que fait une mission ? D'où vient-elle ? Que
   puis-je faire d'ici ?
2. **Un cul-de-sac.** L'organisation `org-platform` de la démo n'a **aucun
   dossier client** : le bouton « Mission » y ouvre une modale dont la liste de
   clients est vide, et « Créer » ne peut rien créer. Le vide ne le disait pas.
3. **Des lignes sans dossier.** La modale « Tâche » appelait `addTask(null, …)` :
   **toute** tâche créée depuis cet écran naissait sans dossier, et sa ligne
   commençait par un séparateur orphelin (« · 12/03/2026 »). Même famille que la
   P107 (« une ligne de tiers porte un tiers »).

Mesures sur la démo :

```
org-platform       : 0 dossier · 0 mission · 0 tâche   → le vide doit renvoyer à « Entreprises »
org-cabinet-demo   : 2 dossiers · 3 missions · 3 tâches → les 3 tâches portent un dossier connu
```

## Les décisions

1. **Deux causes, deux phrases** (`raisonVideMissions`) : sans dossier client,
   « Aucun dossier client » — la mission se rattache toujours à un client, donc le
   geste **n'est pas ici** (`geste: null`, pas de bouton) et la phrase renvoie à
   `Entreprises` ; avec des dossiers, « Aucune mission » + le geste « Créer une
   mission » et ce qu'est une mission (type, échéance, avancement, et le fait
   qu'elle **n'écrit rien en comptabilité**).
2. **Le vide des tâches dit ce qu'est une tâche** (`raisonVideTaches`), et sa
   description change selon qu'il existe déjà des missions (découpage) ou non
   (geste autonome du cabinet).
3. **Une ligne porte son dossier, toujours** (`libelleDossier`) : tâche de cabinet →
   « Sans dossier client » ; dossier supprimé → « Dossier introuvable » ; sinon le
   nom. Jamais `""`, jamais `undefined`, donc jamais de ligne commençant par « · ».
4. **La tâche créée ici porte son dossier** : la modale gagne un champ « Client
   (optionnel) » (défaut « — Cabinet (aucun dossier) — ») et `addTask` reçoit
   `taskForm.companyId || null`. Un champ vide reste un choix explicite, pas un
   oubli silencieux.

## Le périmètre

| Fichier | Geste |
|---|---|
| `src/lib/videMissions.ts` | **nouveau**, pur : `raisonVideMissions`, `raisonVideTaches`, `libelleDossier` |
| `src/pages/Missions.tsx` | deux vides pilotés (gestes compris), deux lignes qui portent leur dossier, champ Client dans la modale tâche |
| `src/lib/__tests__/videMissions.test.ts` | **nouveau**, 15 tests |

## Les critères d'acceptation

- [x] `raisonVideMissions(0)` → « Aucun dossier client », `geste: null`,
      description renvoyant à `Entreprises` ; `raisonVideMissions(2)` → « Aucune
      mission », geste « Créer une mission », phrase disant que la mission
      n'écrit rien.
- [x] `raisonVideTaches(0)` dit qu'une tâche peut se rattacher à un dossier ;
      `raisonVideTaches(3)` dit qu'elle peut détailler une mission.
- [x] `libelleDossier(null, undefined)` → « Sans dossier client » ;
      `libelleDossier("co-x", undefined)` → « Dossier introuvable » ;
      `libelleDossier("co-x", "   ")` → « Dossier introuvable » ; dossier connu →
      son nom ; jamais vide, jamais « undefined ».
- [x] Démo : `org-platform` a 0 dossier (vide nommé) ; `org-cabinet-demo` a
      2 dossiers / 3 missions / 3 tâches, toutes avec un dossier connu.
- [x] L'écran garde : les deux raisons, les deux `action={…geste ?`, les deux
      `libelleDossier(`, le champ « Client (optionnel) »,
      `addTask(taskForm.companyId || null`, et plus aucun `title="Aucune …"` ni
      `addTask(null,`.
- [x] Garde vérifiée **en échec** : `{c?.name}` et `addTask(null,` rétablis →
      2 tests tombent ; restauré → 15/15.
- [x] Cycle complet vert : `tsc` 0, `vitest` **1175/1175** (114 fichiers), build
      12,39 s / 2 562,48 kB, `check:conflicts` propre, `audit:dead` **0 mort,
      0 interne** (883 exports, 105 de test seul), `audit:aria` **0**
      (236 contrôles, 281 boutons).

## Ce que ce lot ne fait pas

- Une tâche ne se **rattache pas encore à une mission** depuis la modale (le type
  `Task` a `missionId`, l'appel le laisse `null`) : c'est un lot à part, il faut
  décider ce qu'une mission affiche de ses tâches.
- Item 14 encore ouvert : `Documents` (2), `Portal` (8), `Companies` (3),
  `AdminPages` (2), `AIAssistant` (1), `StatementsWorkshop` (1),
  `ConformityWorkshop` (2).
