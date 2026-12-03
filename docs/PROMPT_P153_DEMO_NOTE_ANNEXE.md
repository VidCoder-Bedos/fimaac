# P153 — Le dossier de démonstration a une note annexe saisie

> Reste du point 2 de l'inventaire : « noter la saisie des notes de la liasse /
> du dossier démo ». Mesure avant d'écrire : `manualNotes: []` dans le seed.

## Le défaut, mesuré

| Constat (avant ce lot) | Conséquence pour qui découvre le produit |
|---|---|
| `seed.ts` : `manualNotes: []` | les **15** notes qui ne se déduisent d'aucune balance (dirigeants, effectifs, engagements hors bilan…) restent « à compléter » à perpétuité |
| l'écran de saisie n'avait jamais servi | on ne voyait nulle part à quoi ressemble une note **saisie** : ni `entered`, ni `enteredAt`, ni la phrase de complétion qui progresse |
| `describeCompletion` n'avait rien à comparer | « 0/15 saisies, restent … » ne bougeait jamais |

## La règle

> **Une démonstration montre un dossier tenu, pas un dossier vierge.**

Une seule note est saisie — `NOTE_23` (effectif moyen), complète, datée,
attribuée à `user-accountant` ; les quatorze autres restent à compléter, et c'est
précisément le sujet du produit. Rien n'est « inventé » pour autant : des
effectifs sont des **entiers saisis**, pas des montants calculés depuis une
balance (règle de la P17).

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/seed.ts` | une note `NOTE_23` complète (5 lignes N et N-1), exercice courant, auteur `user-accountant` |
| `src/lib/__tests__/demoNotesAnnexes.test.ts` (nouveau) | 5 tests : existence, complétude, unicité, calcul par la liasse, progression de la phrase |
| `src/lib/__tests__/manualNotes.test.ts` | 4 tests de persistance **réécrits** pour ne plus supposer un dossier vide (ils comptent leur propre note, pas le total) |

## Mesures

- `manualNotes` de la démo : **1** entrée, `{ companyId: company.id, exercise: 2026, code: "NOTE_23", authorId: "user-accountant" }` ;
- lignes : **5/5** renseignées, `N = [12, 14, 13, 3, 10]`, `N-1` tous > 0, `isNoteComplete` vrai ;
- une seule note saisie : `[...saved.keys()]` = `["NOTE_23"]` ;
- liasse : `buildNotesAnnex` la place dans `manualNotes` (et **pas** dans les notes calculées), `entered: true`, `manual: true`, première ligne `n = 12` — la saisie n'est pas confondue avec un calcul ;
- `describeCompletion` avant/après : la phrase **change** et annonce une saisie ;
- le reste de la suite (1617 tests) passe : aucun calcul de démonstration n'a bougé.

## Gardes exécutées en échec

| Injection | Défaut simulé |
|---|---|
| une ligne attendue laissée vide (`n: null`) + note datée sur `YEAR - 1` | **6 rouges** (les 5 tests P153 et le test « sépare les exercices et les sociétés », qui constate l'exercice déplacé) |
| restauration | **21/21** |

## Vérifications

`tsc --noEmit` 0 erreur · `vitest` **1617/1617** (147 fichiers) · build 11,85 s /
2 613,43 kB (gzip 742,03) · `check:conflicts` propre · `audit:dead` **965 exports,
820 vivants, 105 de test seul, 0 interne, 0 mort** · `audit:aria` **0** (250
contrôles, 304 boutons) · `audit:tables` **0 anomalie**.

## Reste

- une seule note sur quinze : la démonstration ne montre pas un dossier **complet**,
  seulement une note complète ;
- aucune trace d'audit `SAISIE_NOTE` pour cette note de démonstration (elle est
  écrite directement dans l'état initial, pas par `saveManualNote`) ;
- les valeurs d'effectif sont plausibles, pas sourcées : la démo ne prétend pas
  qu'elles viennent d'un dossier réel ;
- le scellement de la liasse (P66) n'a pas été refait : la note saisie **change
  les figures** qu'un scellement antérieur figerait — aucun scellement n'existe
  dans la démo, donc pas d'écart affiché.
