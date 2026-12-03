# P169 — La progression d'une mission ne contredit pas ses tâches en silence

> Reste de la promesse (7) laissé par la P168 : « `progress` reste saisi à la
> main, il peut contredire les tâches faites ».

## Le défaut, mesuré

`progress` n'est écrit par **aucun geste** : il est saisi à la main, et la carte
d'une mission affichait la barre et son pourcentage sans jamais les confronter
aux tâches que la P168 venait justement de rendre visibles.

Mesure sur les trois missions de la démonstration :

| Mission | Progression déclarée | Tâches | Tâches faites | Ce que les tâches disent |
|---|---|---|---|---|
| Clôture annuelle | **60 %** | 1 (en cours) | 0 | 0 % |
| Révision comptable T1 | **10 %** | 1 (à faire) | 0 | 0 % |
| Déclarations fiscales mensuelles | **40 %** | 1 (à faire) | 0 | 0 % |

Trois missions, trois pourcentages différents, **zéro** tâche terminée : les deux
nombres se contredisaient à l'écran, et rien ne le disait.

## La règle

> **Un chiffre qui peut mentir sans être repris est pire qu'un chiffre absent.**

- la progression **des tâches** se calcule (tâches faites / tâches, arrondie) —
  une tâche « en cours » n'est pas une tâche faite ;
- quand les deux nombres **s'écartent d'au moins un point**, l'écart est écrit
  sous la barre : « 60 % déclaré · 0 % fait selon les tâches — l'écart est nommé,
  pas corrigé. » ;
- on **ne corrige pas** : une progression peut légitimement avancer sur une tâche
  en cours, et c'est un humain qui la saisit ;
- quand les deux nombres s'accordent, **aucune phrase** : on n'avertit pas pour
  rien ;
- une mission **sans tâche** ne se compare à rien (la progression déclarée reste
  seule).

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/rattachementTache.ts` | `ecartProgression` (et `progressionDesTaches`, **interne** : on la lit par l'écart qu'elle produit) |
| `src/pages/Missions.tsx` | la phrase d'écart sous la barre de progression |
| `src/lib/__tests__/progressionMission.test.ts` (nouveau) | 6 tests |

## Mesures

- démonstration : m1 `60` déclaré / **0** calculé, m2 `10` / **0**, m3 `40` / **0** —
  **3** écarts nommés là où il n'y en avait aucun ;
- calcul : `[]` → `null` ; `1` faite → `100` ; `1` à faire → `0` ; `1` faite sur 2
  → `50` ; `1` faite sur 3 → `33` ; une tâche « en cours » → `0` ;
- phrase : « 60 % déclaré · 0 % fait selon les tâches — l'écart est nommé, pas
  corrigé. » ;
- pas de phrase quand les deux se valent (`100/100`, `50/50`, `0/0`) ni sans tâche
  (`{ calcule: null, phrase: null }`).

## Gardes exécutées en échec

| Injection | Rouges |
|---|---|
| seuil d'écart supprimé (plus aucune phrase) | **3** |
| phrase de l'écran débranchée (`{progression.phrase && (` → `{false && (`) | **1** |
| restauration | **6/6** |

## Vérifications

`tsc --noEmit` 0 erreur · `vitest` **1723/1723** (159 fichiers) · `npm run verify`
vert (conflits, `tsc`, trois audits, tests, build 10,92 s / 2 630,62 kB, gzip
747,11) · `audit:dead` **980 exports, 836 vivants, 105 de test seul, 0 inutile,
0 mort** · `audit:aria` **0** · `audit:tables` **0**.

## Reste

- l'écart est **nommé**, pas actionnable : aucun bouton ne propose « aligner la
  progression sur les tâches » ;
- `progress` reste **saisi** : le geste qui le change n'existe pas encore dans
  l'écran (aucune action `setMissionProgress`) ;
- la mesure est **binaire** (fait / pas fait) : une tâche « en cours » ne pèse
  rien, alors qu'elle peut représenter la moitié du travail ;
- aucune de ces phrases n'est **tracée** dans le journal d'audit : c'est un
  constat d'écran, pas un fait du dossier.
