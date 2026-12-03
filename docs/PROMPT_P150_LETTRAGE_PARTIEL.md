# P150 — Le lettrage partiel se déclare, il ne se devine pas

> Promesse 17 : « lettrage partiel explicite ». Jusqu'ici, une ligne se lettrait
> **en entier** : `letterLines` posait un code sur toute la ligne, et le bouton
> exigeait un écart nul.

## Le défaut, mesuré

| Constat (relevé dans `LettrageView` et `actions.ts`) | Conséquence |
|---|---|
| `disabled={sel.size < 2 \|\| !letter \|\| ecart !== 0}` | facture 100 000 + règlement 60 000 : **impossible à lettrer** |
| `letterLines` n'écrit que `l.letter` | aucun moyen de dire « 60 000 de cette ligne sont réglés » |
| la compensation FIFO (P133) réglait le reste **implicitement** | un règlement partiel existait dans les encours sans qu'aucun écran ne l'ait déclaré |
| l'écart affiché (« écart : 40 000 ») était un constat, pas une action | l'utilisateur ne pouvait que constater |

## La règle

> **On ne lettre à moitié que si on le dit — et le reste s'attribue dans l'ordre
> des dates.**

1. un lettrage partiel **nomme son montant** : la ligne garde son code, et
   `letteredAmount` dit la part réellement lettrée ; seule cette part sort de
   l'encours ;
2. le côté le plus petit est lettré **en entier**, le plus grand **du plus ancien
   au plus récent** (même convention que la P133) ;
3. ce qui n'a pas pu être lettré est un **reste annoncé avant le clic**, et il
   reste ouvert dans les encours — donc dans la balance âgée et l'échéancier.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/lettragePartiel.ts` (nouveau) | `repartirLettrage`, `montantLettre`, `montantOuvert` |
| `src/lib/types.ts` | `JournalEntryLine.letteredAmount?: number \| null` |
| `src/lib/encoursOuverts.ts` | une ligne lettrée **en partie** reste ouverte de son reste (le moteur P149 suit sans changement) |
| `src/lib/encoursParTiers.ts` | le motif d'écart « lignes lettrées » compte la **part** lettrée, pas la ligne entière |
| `src/lib/actions.ts` | `letterLines(targets, letter)` accepte un `montant` par ligne ; `unletterLines` efface `letteredAmount` |
| `src/pages/Accounting.tsx` | case « Lettrage partiel », bouton qui dit pourquoi il est désactivé, reste annoncé, badge « partiel » sur le groupe |
| `src/lib/__tests__/lettragePartiel.test.ts` (nouveau) | 20 tests |

## Mesures

- répartition : `100 000 / 100 000` → tout lettré, reste 0, non partiel ;
  `100 000 / 60 000` → **60 000 des deux côtés**, reste **40 000**, partiel ;
  `300 000 (10/01) + 400 000 (10/02) / 500 000` → 300 000 + **200 000** + 500 000,
  reste 200 000 ; une seule sorte de lignes → `allocations = []`, `partiel: false` ;
  lignes laissées de côté → **aucune** allocation ;
- ligne : lettrée en entier → ouvert 0 ; `letteredAmount: 60 000` sur 100 000 →
  ouvert **40 000** ; sur un avoir de 50 000 lettré à 20 000 → ouvert **−30 000** ;
  montant déclaré > ligne → ligne entière ; ligne non lettrée → déclaration ignorée ;
- encours : la facture lettrée à 60 % laisse **40 000** à son échéance du 09/02 ;
  balance âgée et échéancier voient **le même reste** (P149 tient) ;
- réconciliation : écart **60 000** porté par la fiche, motif « 60 000 FCFA de
  lignes lettrées » ;
- démonstration : **aucune** ligne partielle dans le dossier démo (le
  comportement existant ne bouge pas) et l'invariant P149 y tient toujours.

## Gardes exécutées en échec

| Injection | Résultat |
|---|---|
| un lettrage partiel sort la ligne entière de l'encours | **5 rouges** |
| le bouton redevient bloqué dès que l'écart n'est pas nul | **1 rouge** (garde de source) |
| restauration | **20/20** |

## Vérifications

`tsc --noEmit` 0 erreur · `vitest` **1597/1597** (145 fichiers) · build 14,71 s /
2 611,75 kB (gzip 741,47) · `check:conflicts` propre · `audit:dead` **964 exports,
820 vivants, 105 de test seul, 0 interne, 0 mort** · `audit:aria` **0** (250
contrôles, 304 boutons) · `audit:tables` **0 anomalie**.

## Reste

- le lettrage partiel **n'est pas visible dans le grand livre** (la colonne
  lettrage n'affiche que le code) ;
- le FEC écrit un `EcritureLet` pour une ligne partiellement lettrée sans dire la
  part (colonne unique par nature) ;
- `autoLetter` continue de n'apparier que des montants **égaux** : il ne propose
  pas de lettrage partiel automatique ;
- délettrer un lettrage partiel rend la ligne ouverte en entier — il n'y a pas de
  « délettrage partiel ».
