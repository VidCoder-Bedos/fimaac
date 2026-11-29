# P64 — Une clôture qui ne clôt rien

> Prompt archivé avant exécution, 28/11/2026. Lot P64.

## Le constat

Le produit sait clôturer une période (`closePeriod`) et une saisie dans une
période close est refusée (`resolveAccountingDate`, P9). Mais **tout le reste
passait par la bande** :

| Geste | Écrit dans une période close ? |
|---|---|
| `setEntryStatus` (valider / rejeter) | **oui**, aucune vérification |
| `counterEntry` (contrepasser) | **oui** — la date de la source est recopiée telle quelle, `resolveAccountingDate` n'est même pas appelé |
| `letterLines` / `unletterLines` / `autoLetter` | **oui**, aucune vérification |
| `closePeriod` | **oui, sur des brouillons** : on pouvait clôturer un mois dont une écriture restait à valider |

Une période close qui accepte des validations, des contrepassations et du
lettrage ne protège rien : la liasse déposée peut changer après coup sans que
personne ne sache quand. C'est exactement l'inverse de ce qu'un client attend
d'une clôture.

## La décision

Une seule règle, appliquée partout : **une date figée par une clôture ne se
modifie plus par un autre chemin que la réouverture**.

1. **Une seule notion de verrou.** `verrouEcriture(date, exercices, périodes,
   companyId)` s'appuie sur `resolveAccountingDate` (déjà la source de vérité) et
   ne bloque que sur les codes `closed-period` / `closed-fiscal-year`. Aucune
   seconde logique de dates.
2. **Chaque geste refuse et dit pourquoi.** Les actions concernées rendent
   `{ ok, error }` (ou un compteur) au lieu d'échouer en silence : le message
   nomme **la période**, **l'écriture** et **la sortie** (réouvrir).
3. **On ne clôture pas sur des brouillons.** `closePeriod` refuse en nommant le
   nombre et les numéros des pièces non validées : « validez ou rejetez
   explicitement avant de clôturer ». Clôturer n'est pas un geste de rangement.
4. **Le lettrage automatique n'écrit que dans l'ouvert** : il ignore les lignes
   des périodes closes et **dit combien** il en a écartées, au lieu de bloquer
   tout l'appariement pour une ligne.

## Le livré

- `src/lib/periods.ts` : `verrouEcriture`.
- `src/lib/actions.ts` : `setEntryStatus`, `counterEntry`, `letterLines`,
  `unletterLines`, `closePeriod` → `{ ok, error? }` ; `autoLetter` →
  `{ lettered, ignores }`.
- `src/pages/Accounting.tsx` : messages d'erreur en notification non bloquante
  (jamais d'échec muet), succès explicites.
- `src/lib/__tests__/cloture.test.ts` (~9 tests).
- Doc, journal, `RESTE_A_FAIRE.md`.

## Les mesures

- clôturer janvier 2026 avec **1 brouillon** (pièce `VT-…` créée en test) → refus
  « 1 écriture(s) non validée(s) — <pièce> (draft). Validez-les ou rejetez-les
  explicitement avant de clôturer. », période **toujours ouverte**.
- clôturer une période propre → `ok`, audit `CLOSE_PERIOD` « clôturée — 14
  écriture(s) validée(s) », statut `closed` ; re-clôturer →
  « La période janvier 2026 est déjà clôturée. »
- `setEntryStatus(rejected)` sur une écriture de janvier clos → refus nommant
  « janvier 2026 », la pièce et « réouvrez la période » ; statut **inchangé**.
- `counterEntry` sur la même écriture → refus, **aucune** écriture créée
  (compteur `entries` identique).
- `letterLines` / `unletterLines` sur une ligne de janvier clos → refus,
  `letter` **null**.
- `autoLetter` avec janvier clos → `lettered` 0, `ignores` > 0 : les lignes
  ouvertes ne sont pas sacrifiées à une ligne close.
- `reopenPeriod` → validation puis contrepassation **réussissent** (`VT-0001-C`
  créée) ; période ouverte : valider, contrepasser, lettrer **ok**.
- `verrouEcriture` : 2026-01-15 ouvert → non bloqué ; même date sur une période
  close → bloqué ; date hors exercice → **non bloquée** (ce n'est pas une
  clôture, la saisie s'en charge).

## Les vérifications

- `npx tsc --noEmit` : **0 erreur**.
- `npx vitest run` : **685/685** (66 fichiers, 9 nouveaux ; les 676 antérieurs
  passent sans retouche).
- `npx vite build` : **12,81 s**.
- `npm run check:conflicts` : propre.
- Dossier de démonstration : 12 périodes **ouvertes**, **aucun brouillon** →
  gestes habituels inchangés, TVA 2 473 332, IS dû 201 900, crédit 318 100,
  actif = passif 27 960 921.
- Au passage : six appels `toast(message, "danger")` passaient le ton en
  **corps** de notification (l'utilisateur lisait « danger » sous son message) ;
  ils passent par `toastError` / `toastSuccess`.

## Critères d'acceptation

- clôturer une période contenant **1 brouillon** → refus, message nommant la
  pièce, période **toujours ouverte** ;
- clôturer une période propre → succès, audit `CLOSE_PERIOD`, période close ;
- valider un brouillon d'une période close → refus nommant la période et la
  pièce, statut **inchangé** ;
- contrepasser une écriture d'une période close → refus, **aucune** écriture
  créée ;
- lettrer une ligne d'une période close → refus, `letter` **inchangé** ;
- lettrage automatique avec une période close → les lignes ouvertes se lettrent,
  `ignores` compte les lignes écartées ;
- après `reopenPeriod`, les mêmes gestes **réussissent** ;
- dossier de démonstration : 12 périodes ouvertes, aucun brouillon → gestes
  habituels inchangés, chiffres identiques (TVA 2 473 332, IS dû 201 900,
  actif = passif 27 960 921).

## Ce qui reste ouvert

- La clôture d'un **exercice entier** n'est pas un geste à part : clore ses
  douze périodes ne clôt pas l'exercice (`FiscalYear.status`), et l'écran ne le
  propose pas encore — c'est une décision de dossier (rapprochement, liasse
  déposée) qui demande son propre parcours.
- `updateEntry` refuse déjà une **nouvelle date** en période close (via
  `resolveAccountingDate`), mais une écriture close reste modifiable si on la
  déplace vers une date ouverte : c'est un déménagement comptable, pas une
  correction — à trancher si l'on veut l'interdire aussi.
- Les **écritures nées validées** (`counterEntry`, imports exceptionnels)
  passent par le même verrou, mais rien n'empêche encore un import de brouillons
  dans douze mois ouverts d'un exercice qu'on s'apprête à clore en bloc.
