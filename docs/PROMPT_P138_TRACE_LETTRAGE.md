# P138 — Une trace de lettrage nomme ses lignes

> Dernier reste de la P62 : « porter les **identifiants de ligne** dans la trace
> de lettrage ». Ce n'était pas de la cosmétique d'audit.

## Le défaut, mesuré

La P62 datait `DateLet` par le **code** de lettrage : « N ligne(s) lettrées : A ».
Tant que le code n'apparaissait qu'une fois, la date se déduisait ; deux cas la
perdaient pour toujours :

1. **un code réutilisé** — deux comptes de tiers lettrés « A », ou un code repris
   après délettrage : l'export ne datait plus **aucune** ligne, alors que le
   journal d'audit savait parfaitement lesquelles avaient été touchées ;
2. **`unletterLines` n'écrivait aucune trace** — un `EcritureLet` disparaissait du
   FEC sans que rien ne dise qui l'avait retiré, ni quand. C'est exactement ce que
   la P64 avait interdit côté période close ; le journal, lui, restait muet.

Mesuré sur le code d'avant : `buildFec` avec deux traces de code `A` →
`DateLet` **vide** sur les deux lignes, contrôle « 2 sans date » ; et après un
`unletterLines`, `auditLogs.length` **inchangé**.

## La règle

> **Une trace nomme ce qu'elle a touché.** Le texte lisible reste en tête ; une
> partie machine, séparée par un marqueur, porte les couples (écriture, ligne).

`2 ligne(s) lettrées : A · lignes: e1:l1, e2:l2`

Alors `DateLet` **suit la ligne** ; le code unique ne sert plus que de repli pour
l'historique écrit avant ce lot. Et le geste inverse existe enfin :
`UNLETTER`, une phrase par code, avec ses lignes.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/lettrageTrace.ts` (nouveau, pur) | `resumerLettrage`, `resumerDelettrage`, `refsTrace`, `datesDeLettrageParLigne`, `texteSansRefs` ; type `RefLigne` interne |
| `src/lib/actions.ts` | `letterLines` trace ses lignes ; `unletterLines` écrit une trace `UNLETTER` par code (et rien quand il n'y a rien à retirer) |
| `src/lib/fec.ts` | `DateLet` = trace de la ligne, sinon code unique, sinon vide ; le contrôle dit combien de dates viennent de la ligne et combien du code |
| `src/pages/AdminPages.tsx` | le journal d'audit affiche le texte **sans** les identifiants (`texteSansRefs`) — la donnée reste entière dans `after` |
| `src/lib/__tests__/lettrageTrace.test.ts` | 13 tests |

## Mesures

- forme : compte et liste disent la même chose (3 refs dont 1 doublon → « 2 » et
  deux couples) ; aller-retour exact ; partie machine abîmée → morceaux écartés,
  jamais devinés ; trace P62 sans lignes → `[]` ;
- dates : deux lignes du même code → **04/05** et **09/05** ; une ligne relettrée
  garde sa date la plus récente quel que soit l'ordre du journal ; `UNLETTER` ne
  date rien ;
- FEC : deux factures lettres « A » → `20260504` / `20260509`, contrôle `ok`,
  « 2 par la trace de leur propre ligne » ; traces P62 identiques → date vide,
  `warning`, « 2 sans date » (comportement historique préservé) ;
- actions : `letterLines` → trace `LETTER` nommant la ligne ; `unletterLines` →
  `UNLETTER` nommant la ligne, journal +2 ; délettrage sans code → **aucune**
  trace vide ;
- écran : `texteSansRefs` retire les identifiants, une trace sans partie machine
  se lit telle quelle.

## Gardes exécutées en échec

| Injection | Résultat |
|---|---|
| `fec.ts` revient au code seul (`datesParLigne` ignoré) | 1 rouge — « un code réutilisé ne perd plus la date » |
| `letterLines` réécrit l'ancien texte sans identifiants | 1 rouge — « lettrer écrit une trace qui nomme la ligne » |
| restauration | **13/13** |

## Vérifications

`tsc --noEmit` 0 erreur · `vitest` **1427/1427** (133 fichiers) · build 10,3 s /
2 586,4 kB · `check:conflicts` propre · `audit:dead` **929 exports, 0 mort,
0 interne, 103 de test seul** · `audit:aria` **0** (240 contrôles, 295 boutons).

## Reste

- `LETTER` reste une trace **par code** : un lettrage groupé de trois codes écrit
  trois traces (voulu — une phrase par code) ;
- la partie machine est du texte : un identifiant contenant `:` ou `,` la casserait
  (les identifiants sont des UUID, sans ces caractères) ;
- le lettrage **partiel** explicite (un règlement qui éteint une partie d'une
  facture) reste ouvert : ici on date un lettrage, on ne le module pas.
