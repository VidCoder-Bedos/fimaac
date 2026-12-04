# P179 — Une règle qui change prend une version, elle ne se réécrit pas

> Restes nommés par la P177 (« la date n'est pas versionnée : elle s'écrase »,
> « rien n'empêche deux règles du même code de se chevaucher », « taux et date
> s'enregistrent par deux boutons : deux traces pour un seul geste »).

## Le défaut, mesuré

| Geste à l'écran | Ce qu'il écrit | Ce qui reste |
|---|---|---|
| « Enregistrer » (taux + vérifié) | `updateTaxRate` mute **toutes** les règles du code, y compris celles qui portent une date passée | aucune trace de l'ancien taux hors journal |
| « Enregistrer la date » | `daterRegleFiscale` **écrase** `effectiveFrom` | la version précédente n'existe plus nulle part |
| les deux à la suite | le même taux daté du 01/07 remplace le taux de janvier | **deux** traces pour un seul geste métier |

Et rien n'empêche deux règles du même code de prendre effet le même jour : la
plus récente l'emporte silencieusement, l'autre devient **inatteignable** sans
qu'aucun écran ne le dise.

## La règle

> **Un changement de taux est un fait daté : il crée une version. Une date déjà
> prise, ou antérieure à celle qu'on remplace, est refusée — et un seul bouton
> enregistre le geste, donc une seule trace le raconte.**

- `verdictNouvelleVersion`, quatre issues et un seul verdict par geste :
  `rien` (la valeur est déjà là), `maj` (même date : taux et badge corrigés sur
  place, `TAX_RULE_EDIT`), `date` (même taux : la date de **cette** version se
  corrige, `TAX_RULE_DATE`), `nouvelle` (taux différent : une version datée naît,
  `TAX_RULE_VERSION`) ;
- refus nommés : date irréelle, taux hors 0–100, **date déjà prise** par une autre
  reprise du même code, **date antérieure** à celle qu'on remplace ;
- `enregistrerVersionRegle(id, { taux, dateEffet, verifie })` crée une copie
  datée (id `${id}~${date}`, même code, même source, **mêmes seuils**), laisse la
  devancière **intacte**, et trace `TAX_RULE_VERSION` avec les deux taux ;
- l'écran de la règle n'a plus qu'**un** bouton, et affiche les versions du même
  code triées par date — la résolution par date devient visible.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/versionsRegle.ts` | `versionsDuCode`, `verdictNouvelleVersion`, `libelleVersion` |
| `src/lib/actions.ts` | `enregistrerVersionRegle` ; `updateTaxRate` et `daterRegleFiscale` **supprimés** |
| `src/lib/auditLibelles.ts` | `TAX_RULE_VERSION` |
| `src/pages/Tax.tsx` | un seul bouton, liste des versions |
| `src/lib/__tests__/versionsRegle.test.ts` | 11 tests |

## Mesures attendues

| Cas | Attendu |
|---|---|
| 20 % au 2026-07-01 | nouvelle règle `rule-tva~2026-07-01`, TVA inchangée à 18 % au 01/01, type défaut à 19 % |
| le 30/06 | 18 % · le 01/07 | 20 % |
| date déjà prise | refus « prend déjà effet au … » |
| date antérieure | refus « ne peut pas prendre effet avant celle qu'elle remplace » |
| même date | mise à jour sur place, **aucune** règle créée |
| même taux, date corrigée | la date bouge, **aucun** doublon |
| rien ne change | **0** trace |
| taux `-1`, `120`, `NaN`, date `2026-02-30` | refus, **0** trace |
| seuils | recopiés sur la nouvelle version |
