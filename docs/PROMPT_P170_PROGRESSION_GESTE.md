# P170 — La progression d'une mission se change d'un geste, et ce geste est borné

> Restes laissés par la P169 : « l'écart est nommé, pas actionnable » et « aucune
> action ne change `progress` ».

## Le défaut, mesuré

La P169 avait rendu visible la contradiction — « 60 % déclaré · 0 % fait selon
les tâches » — sans donner le moyen de la résoudre.

| Geste | Ce qui était possible avant ce lot |
|---|---|
| voir que la progression contredit les tâches | **oui** (P169) |
| corriger la progression | **non** — aucune action n'écrit `progress` |
| empêcher une progression à 120 % ou à −5 % | **non** — rien ne borne la valeur |

Mesure sur la démonstration : **3** missions affichent un écart nommé, **0**
action ne permet de le résoudre, **0** trace `MISSION_PROGRESS`.

## La règle

> **Un écart nommé doit pouvoir se résoudre là où il est nommé.**

- `setMissionProgress(missionId, valeur)` : la valeur est **bornée** (0–100,
  arrondie) — `120` devient `100`, `-5` devient `0`, `42.6` devient `43` ;
- ce qui n'est **pas un nombre** (`NaN`, `null`, `Infinity`) n'est pas ramené à 0 :
  c'est un **refus nommé** (« Progression illisible »), sinon un `NaN` entrerait
  dans le dossier ;
- une mission **inconnue** est refusée en la nommant ;
- l'écriture est **tracée** (`MISSION_PROGRESS`, entité `Mission`, `after` portant
  l'avant et l'après : « Progression 60 % → 0 % »), scellée dans la chaîne ;
- un geste qui **ne change rien** ne trace rien ;
- l'écran offre le geste **là où l'écart est écrit** : un bouton « Aligner sur les
  tâches (N %) » sous la phrase de la P169, avec la cible dans son libellé.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/rattachementTache.ts` | `bornerProgression` (0–100, arrondi, `null` si non numérique) |
| `src/lib/actions.ts` | `setMissionProgress` : bornage, refus nommés, audit, idempotence |
| `src/lib/auditLibelles.ts` | `MISSION_PROGRESS` → « Progression d'une mission » ; entité `Mission` |
| `src/pages/Missions.tsx` | bouton « Aligner sur les tâches (N %) » sous l'écart nommé |
| `src/lib/__tests__/progressionGeste.test.ts` (nouveau) | 8 tests |
| `src/lib/__tests__/auditLibelles.test.ts` · `progressionMission.test.ts` | gardes recalées (exception « Mission » déjà française, cible du geste) |

## Mesures

- bornage : `0`→`0`, `60`→`60`, `100`→`100`, `120`→`100`, `-5`→`0`, `42.6`→`43`,
  `null`/`undefined`/`NaN`/`Infinity` → `null` ;
- démonstration : `m1` **60 %** déclaré, tâche non faite → cible **0 %** ;
  `setMissionProgress("m1", 0)` écrit `0`, **1** trace
  (`entity: "Mission"`, `after: "Progression 60 % → 0 %"`, `hash` présent) et
  l'écart de la P169 **disparaît** (`ecartProgression(0, taches).phrase === null`) ;
- `setMissionProgress("m2", 120)` → `100`, trace « Progression 10 % → 100 % » ;
- `NaN` → refus, `progress` inchangé à **60**, **0** trace ;
- même valeur → **0** trace.

## Gardes exécutées en échec

| Injection | Rouges |
|---|---|
| garde d'idempotence retirée (trace même sans changement) **et** bouton de l'écran débranché | **2** |
| restauration | **8/8** |

## Vérifications

`tsc --noEmit` 0 erreur · `vitest` **1731/1731** (160 fichiers) · `npm run verify`
vert (conflits, `tsc`, trois audits, tests, build 12,70 s / 2 631,76 kB, gzip
747,40) · `audit:dead` **982 exports, 838 vivants, 105 de test seul, 0 inutile,
0 mort** · `audit:aria` **0** · `audit:tables` **0**.

## Reste

- l'écran ne propose **que** l'alignement sur les tâches : aucune saisie libre
  d'une progression (l'action l'accepte, le formulaire n'existe pas) ;
- une tâche « en cours » ne pèse **rien** dans la cible : aligner sur 0 % une
  mission dont la seule tâche est en cours efface un travail commencé ;
- la trace dit l'avant et l'après **en pourcentage**, jamais la raison du
  changement ;
- `Mission` est la première entité dont le libellé **est** le code (mot français) :
  la garde P162 porte désormais une exception nommée, à ne pas élargir.
