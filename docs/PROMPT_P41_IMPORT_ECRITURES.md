# PROMPT — Lot 45 : l'import d'écritures, qui passe par le contrôle d'exercice

> Prompt rédigé **avant** exécution, exécuté immédiatement.

## Contexte constaté (registre, point 19)

Le registre portait :

> Reste : la **saisie en lot** (import d'écritures) qui ne passe pas encore par
> ce contrôle.

Vérification faite : il n'existait **aucun** import d'écritures. `addEntry`
(P9/P24) place chaque pièce dans l'exercice qui contient sa date, refuse une date
hors bornes et crée la période mensuelle manquante — mais rien ne permettait
d'alimenter un dossier autrement qu'écriture par écriture. Un cabinet qui reprend
un dossier disposait donc de deux options : la ressaisie, ou un script.

## Spécification

| # | Exigence | Traduction |
|---|---|---|
| 1 | Lire un fichier délimité | `parseEntriesDelimited` : séparateur deviné, guillemets respectés, en-têtes reconnus dans **n'importe quel ordre** |
| 2 | Regrouper par **pièce** | date + numéro de pièce font l'écriture ; chaque ligne du fichier devient une ligne d'écriture |
| 3 | Ne rien deviner | date illisible → refus ; montant illisible → refus ; ligne à zéro → refus |
| 4 | Équilibre vérifié | une pièce dont débit ≠ crédit est refusée **avec l'écart chiffré** |
| 5 | Le plan est la référence | un compte absent du plan est refusé ; un sous-compte d'un collectif connu passe |
| 6 | Le journal est résolu, pas inventé | code exact, sinon opérations diverses, sinon premier journal — et l'import **dit** lequel |
| 7 | Le contrôle d'exercice s'applique | chaque pièce passe par `resolveAccountingDate` ; une date hors exercice est refusée, jamais rangée ailleurs |
| 8 | Rien n'est validé d'office | les pièces importées arrivent en **brouillon**, numérotées à la suite du journal |
| 9 | Un rapport, pas un « ok » | lignes refusées, motifs, totaux débit/crédit affichés dans l'écran |

## Décisions

| Décision | Raison |
|---|---|
| Une ligne = une ligne d'écriture (et non une écriture par ligne) | c'est le format que produisent les logiciels comptables et les exports de journaux ; l'écriture se reconstitue par pièce. |
| Refus plutôt que correction | égaliser une pièce déséquilibrée, arrondir un montant ou déplacer une date fausserait la comptabilité en silence — exactement ce que l'audit reprochait ailleurs. |
| Le brouillon comme statut d'arrivée | un import est une **saisie en masse**, pas une validation en masse : la relecture humaine reste obligatoire. |
| Le journal est résolu par l'action, pas par le lecteur | le lecteur ne connaît pas le dossier ; l'action, si. Elle choisit et elle l'écrit dans le rapport. |
| Un avertissement par pièce pour un journal inconnu | répéter la même phrase sur chacune des huit lignes d'une pièce rend le rapport illisible. |
| Les comptes sont comparés au plan du dossier | un import qui accepterait `9999` créerait une balance impossible à rattacher à la liasse. |

## Fichiers touchés

`src/lib/entryImport.ts` (nouveau : lecture, regroupement, contrôles, rapport) ·
`src/lib/actions.ts` (`importEntries` : placement par `resolveAccountingDate`,
résolution du journal, numérotation, audit `IMPORT_ENTRIES`) ·
`src/pages/Accounting.tsx` (bouton « Importer (CSV) », modale, rapport ligne à
ligne) · `src/lib/__tests__/entryImport.test.ts` (nouveau, 13 tests).

## Vérifications attendues

`tsc` 0 erreur · `vitest` complet · build · `check:conflicts` · dossier de
démonstration inchangé (TVA nette **2 473 332**, aucune écriture ajoutée).
