# P171 — Une tâche en retard se voit

> Reste laissé par la P168 : « rien ne dit combien de tâches d'une mission sont en
> retard (échéance dépassée), ni ne les met en avant ».

## Le défaut, mesuré

Chaque tâche porte une `dueDate`, et **rien** ne la comparait à aujourd'hui.

| Tâche de la démonstration | Échéance | État | Ce que l'écran en disait |
|---|---|---|---|
| Rapprochement bancaire janvier | 2026-02-20 | en cours | une date, sans commentaire |
| Collecter pièces justificatives | 2026-03-30 | à faire | idem |
| Téléverser relevés bancaires | 2026-02-18 | à faire | idem |

Au 3 décembre 2026, les **trois** sont échues et aucune n'est terminée : ni badge,
ni compteur, ni ordre ne le signalait. Une échéance qui a passé sans un mot est
une échéance décorative.

## La règle

> **Une échéance dépassée se dit là où la tâche se lit.**

- le retard se juge sur la **date**, avec aujourd'hui en paramètre (aucune horloge
  cachée dans la fonction) ;
- une tâche **faite** n'est jamais en retard ;
- une tâche **sans échéance** non plus : on n'invente pas de retard ;
- le **jour même** de l'échéance n'est pas encore un retard ;
- le badge « En retard » apparaît aux **deux** endroits où la tâche se lit : la
  liste des tâches et le dépliage d'une mission ;
- un compteur nomme le retard sous le titre « Tâches » : « 3 tâches en retard au
  03/12/2026 » ;
- la date s'écrit **en clair** (`03/12/2026`) sans dépendre du fuseau.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/rattachementTache.ts` | `tacheEnRetard`, `phraseRetard` (et `tachesEnRetard`, `jourEnClair` **internes**) |
| `src/pages/Missions.tsx` | date du jour calculée une fois, compteur sous le titre, badge sur la ligne et dans le dépliage |
| `src/lib/__tests__/retardTache.test.ts` (nouveau) | 4 tests |

## Mesures

- `2026-02-20` « à faire » au `2026-12-03` → **en retard** ; « en cours » → **en
  retard** ; « terminée » → **pas en retard** ;
- échéance le jour même → **pas en retard** ; échéance future → pas ; échéance
  vide → pas ;
- démonstration : **3** tâches, **3** en retard, phrase « 3 tâches en retard au
  03/12/2026 » ;
- singulier : « 1 tâche en retard au 03/12/2026 » ; sans retard → `null` ;
- date non formatée (`bancal`) → écrite telle quelle, sans invention.

## Gardes exécutées en échec

| Injection | Rouges |
|---|---|
| une tâche faite comptée comme en retard **et** compteur de l'écran supprimé | **3** |
| restauration | **4/4** |

## Vérifications

`tsc --noEmit` 0 erreur · `vitest` **1735/1735** (161 fichiers) · `npm run verify`
vert (conflits, `tsc`, trois audits, tests, build 13,58 s / 2 632,48 kB, gzip
747,58) · `audit:dead` **984 exports, 840 vivants, 105 de test seul, 0 inutile,
0 mort** · `audit:aria` **0** · `audit:tables` **0**.

## Reste

- le retard ne **s'ordonne** pas : les tâches gardent l'ordre de la base, une
  échue n'est pas remontée en tête ;
- aucun geste de **report** d'échéance (ni « repousser d'une semaine », ni saisie
  d'une nouvelle date depuis l'écran) ;
- la démonstration est en retard **partout** : trois tâches échues sur trois, ce
  qui ne montre pas un dossier à jour ;
- le retard n'est pas **tracé** (ce n'est pas un fait du dossier, c'est une
  lecture d'écran) et n'entre dans aucune alerte.
