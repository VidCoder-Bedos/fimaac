# P184 — Le registre se lit par code, et la version en vigueur se voit

> Reste nommé par le journal de la P179 : « `AdminRegulatory` montre les règles
> une à une sans les regrouper par code ».

## Le défaut, mesuré

L'écran d'administration listait `db.taxRules.map(...)` — **à plat**. Depuis la
P179, un même code peut porter plusieurs reprises : avec 18 % au 2026-01-01 et
20 % au 2027-01-01, l'écran affichait deux cartes « TVA — TVA taux normal »
identiques en apparence, sans hiérarchie et sans dire **laquelle vaut
aujourd'hui**. Et deux versions datées du même jour (possibles dans les données
antérieures, refusées à la saisie depuis la P179) restaient invisibles : la plus
récente l'emportait en silence.

## La règle

> **Un code se lit une fois, ses versions se lisent en dessous — et celle qui
> vaut aujourd'hui est désignée.**

- `regrouperParCode(rules, dateDuJour)` : groupes triés par code, versions
  triées par date (les règles sans date d'abord), `enVigueur` = la plus récente
  datée au plus tard du jour, `doublons` = dates portées par plus d'une version ;
- `phraseGroupe` : « 2 versions · en vigueur au 2027-03-01 : 20 % depuis le
  2027-01-01 » ou « 1 version · aucune version en vigueur au 2026-06-30 » ;
- `phraseDoublons` : « Deux versions portent la même date d'effet (2026-01-01) :
  une seule peut s'appliquer, la plus récente l'emporte en silence. » ;
- l'écran montre la carte du code, la phrase, l'alerte de doublon, puis la liste
  des versions avec la mention **« en vigueur »** sur la bonne ligne.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/registreParCode.ts` | `regrouperParCode`, `phraseGroupe`, `phraseDoublons` |
| `src/pages/AdminPages.tsx` | `AdminRegulatory` groupé par code, version en vigueur désignée |
| `src/lib/__tests__/registreParCode.test.ts` | 10 tests |

## Mesures attendues

| Cas | Attendu |
|---|---|
| 18 % au 2026-01-01, 20 % au 2027-01-01 | un groupe, deux versions, `enVigueur` = 2026 au 30/06/2026, 2027 au 01/03/2027 |
| aucune version datée avant le jour | `enVigueur = null`, la phrase le dit |
| règle sans date | première de la liste, la version datée reste en vigueur |
| trois codes | groupes triés `IS`, `TSS`, `TVA` |
| deux versions au même jour | `doublons = ["2026-01-01"]` + phrase |
| registre vide | aucun groupe |
