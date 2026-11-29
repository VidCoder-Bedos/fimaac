# P51 — La vue cabinet, et une seule fonction de contrôle fiscal

> Prompt exécuté tel quel. Ce document est le prompt **et** le compte rendu.

## Le constat

La P50 calculait les contrôles fiscaux **dans l'écran du dossier**. Une vue
cabinet aurait donc été une seconde implémentation du même contrôle — exactement
ce que ce chantier corrige depuis la P43. Et une seconde lecture avait un défaut
de jugement : un dossier **qui n'a encore rien déposé** ressortait « critique »,
ce qui est faux. L'absence de dépôt n'est pas une incohérence.

## La décision

1. **Une seule entrée par dossier** : `fiscalChecksPourDossier({ company, entries,
   accounts, declarations, taxAdjustments, tvaRate, exercise })` compose la
   liquidation de la liasse depuis la balance, lit le crédit et le déficit dans
   les déclarations, puis appelle `runFiscalChecks`. L'écran Fiscalité et la vue
   cabinet passent **tous les deux** par elle : le code dupliqué a disparu de
   `Tax.tsx`.
2. **L'absence n'est pas un écart** :
   - `tva-somme` sans aucune déclaration de l'exercice → **information** ;
   - `tva-manquant` sans aucune déclaration → **information** ;
   - `is-liasse-*` sans déclaration IS → **un seul constat informatif** (« la
     liasse ne peut pas être rapprochée »), pas trois écarts contre une
     déclaration qui n'existe pas.
   La synthèse expose donc `ok / infos / warnings / criticals`, et la somme des
   quatre égale le nombre de contrôles.
3. **Vue cabinet** : `runCabinetFiscalChecks(dossiers)` rend une ligne par
   dossier, triée du plus grave au plus sain (puis par nombre de critiques, puis
   par nom), avec les points à traiter. Elle est affichée dans le Centre de
   conformité, à côté des contrôles croisés.

## Les mesures

`cabinetFiscal.test.ts` (7 tests) :

| Cas | Résultat |
|---|---|
| dossier sans aucune déclaration | `tva-somme` et `tva-manquant` en **information**, **0 critique** |
| déclaration d'exemple du seed (90 000 FCFA) | **critique** — attendu 2 473 332, constaté 90 000 : le contrôle nomme un vrai écart du dossier de démonstration |
| exercice entièrement déclaré (12 mois + IS) | `tva-somme` **conforme** (2 473 332 = 2 473 332), **0 critique**, rapprochement liasse **conforme** |
| doublon introduit par un changement de périodicité (janvier + T1) | **critique**, « janvier » nommé |
| IS non déclaré | `is-liasse-base` **absent**, un constat informatif citant l'impôt dû de la liasse (201 900) |
| vue cabinet, deux dossiers | une ligne par dossier, statuts **ordonnés** du plus grave au plus sain, doublon du second dossier listé dans ses points |
| dossier sans écriture | **0 critique**, aucun point, aucun rapprochement liasse inventé |

## Les vérifications

| Contrôle | Résultat |
|---|---|
| `tsc --noEmit` | 0 erreur |
| `vitest run` | **578/578** (53 fichiers, +7) |
| `npm run build` | 9,83 s |
| `check:conflicts` | 0 marqueur |
| Dossier de démonstration | chiffres inchangés (TVA 2 473 332, IS dû 201 900) ; son écart de déclaration est désormais **visible et nommé** |

## Ce qui reste

- La vue cabinet ne permet pas d'**ouvrir** le dossier depuis la ligne (le
  changement de dossier est une action d'en-tête) : elle classe et résume.
- Les contrôles restent limités à l'exercice courant et à la TVA/IS ; la DAS et
  la CNSS déclarées restent dans `crossCheck.ts`.
- Aucun historique : un écart corrigé disparaît sans trace de sa correction (le
  journal d'audit porte les actions, pas le suivi des écarts).
