# P140 — L'écart de la balance âgée a un nom : le tiers

> Reste de la P135 : « écart non détaillé ligne à ligne · verdict global au
> dossier (pas de réconciliation par tiers) ». La P135 disait *qu'il y avait* un
> écart et *une* de ses causes ; elle ne disait jamais **quelle fiche** le porte.

## Le défaut, mesuré

`rapprocherBalanceAgee` ne connaît que trois nombres : total de la balance âgée,
solde des comptes collectifs, nombre de lignes sans tiers. Sa phrase finale est
donc la même pour tous les dossiers dont les lignes ont un tiers :

> « Aucune ligne collective sans tiers : l'écart vient donc des règles d'encours. »

Deux causes **concrètes et nommables** y étaient pourtant fondues :

| Cause | Pourquoi la balance âgée ne la voit pas |
|---|---|
| une ligne **lettrée** | le lettrage est souverain : la ligne sort de la balance âgée, pas du grand livre |
| une ligne **imputée à un autre compte** que le collectif de sa fiche (411 au lieu de 4111) | la balance âgée ne regarde que `t.collective` |

Un cabinet ne peut rien faire de « l'écart vient des règles d'encours ». Il peut
tout faire de « `CLI001` : 100 000 FCFA imputés au compte 411 au lieu de 4111 ».

## La règle

> **Un écart sans nom est un écart qu'on ne corrige pas.**

La partition du solde collectif est **exhaustive** — trois seaux qui doivent
couvrir exactement ce solde, sinon la partition se trompe :

1. les lignes **rattachées à une fiche connue** → un écart par fiche ;
2. les lignes **sans tiers** (P135) ;
3. les lignes portant un **tiers inconnu du dossier** (cicatrice d'une
   suppression d'avant la P139).

Chaque écart de fiche a une cause **constatée ou aucune** : lettrage, imputation,
ou le silence — on n'invente pas la troisième.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/encoursParTiers.ts` (nouveau, pur) | `partitionnerEnCours` → écarts par fiche (solde, encours, écart, motifs), `sansTiers`, `tiersInconnus`, `soldeFiches`, `ecartParTiers` ; types internes |
| `src/pages/Financials.tsx` | sous le verdict de la P135 : les 3 fiches qui portent le plus gros écart, leur cause, et les seaux hors fiches ; rien quand la balance âgée tombe juste |
| `src/lib/__tests__/encoursParTiers.test.ts` | 14 tests |

## Mesures

- **exhaustivité** : 100 000 (fiche couverte) + 420 000 (fiche mal imputée) +
  30 000 (sans tiers) + 12 000 (tiers inconnu) = **562 000**, exactement le solde
  collectif de la fixture ; un brouillon de 999 000 n'entre dans aucun seau ;
- **causes** : ligne lettrée de 100 000 → écart 100 000, « … de lignes lettrées :
  le lettrage sort de la balance âgée, pas du grand livre » ; ligne au 411 pour
  une fiche au 4111 → « … imputés au compte 411 au lieu de son collectif 4011 » ;
  les deux → deux motifs, lettrage d'abord ; écart sans cause → `motifs: []` ;
- **signe et ordre** : balance âgée à 25 000 pour 0 au grand livre → écart
  **−25 000** ; tri par valeur absolue puis par code (`FOU001, CLI001, CLI002`) ;
- **pont avec la P135, sur la démonstration** :
  `ecartParTiers + sansTiers + tiersInconnus === verdict.ecart` — les deux
  verdicts ne peuvent plus se contredire ;
- **écran** : gardes de source (partition calculée avec la balance âgée de
  l'écran, détail seulement si `!verdictAge.ok`, phrase « Aucune fiche
  n'explique l'écart », top 3, seaux annoncés).

## Gardes exécutées en échec

| Injection | Résultat |
|---|---|
| causes neutralisées (`if (false && …)` sur lettrage et imputation) | 3 rouges (imputation, lettrage, cumul) |
| écran : détail sans condition et sans phrase de silence | 1 rouge (garde de source) |
| restauration | **14/14** |

## Vérifications

`tsc --noEmit` 0 erreur · `vitest` **1459/1459** (135 fichiers) · build 12,20 s /
2 594,07 kB · `check:conflicts` propre · `audit:dead` **936 exports, 0 mort,
0 interne, 104 de test seul** · `audit:aria` **0** (242 contrôles, 298 boutons).

## Reste

- l'écart n'est pas détaillé **ligne à ligne** (une fiche = un écart et ses
  causes, pas la liste des pièces fautives) ;
- seules deux causes sont nommées : une écriture **validée après coup** ou un
  changement de `collective` sur la fiche produiraient un écart muet — c'est
  volontaire, le silence est préféré à une cause inventée ;
- la partition ne regarde que les préfixes `40`/`41` (pas de collectif
  paramétré par dossier) ;
- l'écran affiche les 3 plus gros écarts : au-delà, il compte.
