# P193 — Une corbeille ne grossit pas sans fin : une version peut être oubliée

> Reste nommé par la P189 : « la corbeille ne se purge pas — une version retirée
> y reste indéfiniment ».

## Le défaut, mesuré

La P189 a rangé les versions retirées au lieu de les effacer. Bien — mais **sans
sortie** : `taxRuleTrash` ne faisait que croître. Un registre qui garde tout pour
toujours n'a pas de corbeille, il a une seconde archive ; et le mot « oublié »
n'était plus possible dans le produit.

## La règle

> **Une version retirée peut être oubliée — après un trimestre, avec son motif,
> et le journal garde ce qui disparaît.**

- `verdictOubli(corbeille, id, motif, dateJour)` refuse, en le nommant : une
  entrée inconnue, un motif de moins de 3 caractères, et une entrée **trop
  récente** — le refus donne le nombre de jours écoulés et la date à partir de
  laquelle elle devient oubliable ;
- le délai est `JOURS_AVANT_OUBLI = 90` : le temps d'une relecture, celui de
  s'apercevoir qu'un retrait était une erreur et de le réparer ;
- `oublierVersionRegle(id, motif)` retire l'entrée et trace `TAX_RULE_FORGET`
  avec **tout ce qui disparaît** : code, date d'effet, taux, motif du retrait,
  motif de l'oubli ;
- la corbeille affiche, pour chaque entrée, « oubliable à partir du 2027-03-01
  (encore 80 jour(s)) » ou « oubliable dès maintenant », et un bouton **Oublier**
  qui demande son motif.

## Défaut trouvé en écrivant les tests

`phraseOubli` levait `RangeError: Invalid time value` sur une date de retrait
illisible (donnée ancienne, import abîmé) — et l'écran rend ce badge pour
**chaque** entrée : une seule date abîmée suffisait à casser l'écran
d'administration. Elle dit désormais « date de retrait illisible — oubliable
après vérification », et le verdict refuse l'oubli (0 jour compté).

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/corbeilleRegles.ts` | `JOURS_AVANT_OUBLI`, `joursEnCorbeille`, `phraseOubli`, `verdictOubli`, `phraseOubliTrace` |
| `src/lib/actions.ts` | `oublierVersionRegle` |
| `src/lib/auditLibelles.ts` | `TAX_RULE_FORGET` |
| `src/pages/AdminPages.tsx` | échéance d'oubli par entrée, bouton et modale |
| `src/lib/__tests__/oubliVersion.test.ts` | 8 tests |

## Mesures attendues

| Cas | Attendu |
|---|---|
| retrait de 3 jours | refus : « depuis 3 jour(s) — … qu'après 90 jours (oubliable à partir du …) » |
| 89 jours | refus, « depuis 89 jour(s) » |
| 90 jours | accepté |
| motif `"ab"` | refus, « au moins 3 caractères » |
| entrée inconnue | « inconnue dans la corbeille » |
| oubli accepté | entrée retirée, registre inchangé, trace `TAX_RULE_FORGET` complète |
| oubli refusé | ni corbeille, ni registre, ni journal ne bougent, **0** trace |
| oublier deux fois | refus |
| date illisible | phrase dédiée, aucun `Invalid time value` |

## Gardes

- contrôle du délai neutralisé → **2 rouges** ;
- `splice` de l'entrée retiré → **2 rouges** ;
- restauré → 8/8.
