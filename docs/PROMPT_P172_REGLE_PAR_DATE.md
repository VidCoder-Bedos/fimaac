# P172 — Une règle fiscale ne vaut qu'à partir de sa date d'effet

> Reste laissé par la P170 (registre, item 8 de la section 2) : « reste
> l'**édition** des règles par l'écran et l'effet **par date** (une règle qui
> change au 1er juillet) ».

## Le défaut, mesuré

Le registre (`taxRules`) empilait les versions d'une même règle, et la P154 avait
appris à choisir **la bonne version pour l'exercice**. Mais une version ne dit
pas **quand** elle s'applique dans l'année : deux règles de version « 2026 » sont
indiscernables, et c'est la première du tableau qui calculait — donc une règle
entrée en vigueur au 1er juillet recalculait **juin**.

Mesure du registre de démonstration avant ce lot :

| Règle | Taux | Version | `effectiveFrom` |
|---|---|---|---|
| `rule-tva` | 18 % | 2026 | **absent** |
| `rule-is` | 27 % | 2026 | **absent** |
| `rule-tss` | 0 % | 2026 | **absent** |

Aucune règle ne portait de date : le défaut n'était donc pas visible sur le
dossier de démonstration — c'est précisément ce qui le rendait dangereux.

## La règle

> **Une règle fiscale ne vaut qu'à partir de sa date d'effet — un taux changé au
> 1er juillet ne calcule pas juin.**

- `TaxRuleRef.effectiveFrom?: string` (`AAAA-MM-JJ`) ; **absente = valable sur
  toute période** (comportement d'avant, aucun dossier existant ne casse) ;
- la date de référence est la **fin de la période déclarée**, pas « aujourd'hui » :
  juin se déclare au 30 juin, un trimestre au dernier jour du trimestre, un
  exercice au 31 décembre ;
- parmi les règles déjà en vigueur à cette date, la **plus récente** l'emporte,
  et une règle **sans** date d'effet passe après celles qui en portent une ;
- une règle qui prend effet **après** la date est **écartée** et son écart est
  nommé : « Règle en vigueur au 2026-06-30 · 1 version(s) écartée(s) car prenant
  effet après (2026-07-01) » ;
- si **aucune** règle n'est encore en vigueur, la plus proche est retenue mais la
  résolution devient **indicative** : « Aucune règle n'est encore en vigueur au
  X : la plus proche (effet du Y) est retenue — montant indicatif. » ;
- sans date transmise, `resolveTaxRule` se comporte **exactement** comme avant.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/types.ts` | `TaxRuleRef.effectiveFrom?` |
| `src/lib/taxRegime.ts` | `reglesEnVigueurAu` (**interne**) branché après `versionsApplicables` ; `resolveTaxRule(…, dateEffet?)` |
| `src/lib/actions.ts` | `generateTvaDeclaration` → `finDePeriode` (dernier jour du mois/trimestre déclaré) · `generateIsDeclaration` → `${exercise}-12-31` |
| `src/pages/Tax.tsx` | les deux `resolveTaxRule` de l'écran passent la fin d'exercice |
| `src/lib/__tests__/reglesParDate.test.ts` | 8 tests |

## Mesures

| Cas | Attendu | Obtenu |
|---|---|---|
| 18 % depuis le 01/01, 9 % depuis le 01/07 — au 30/06 | règle à 18 %, mention d'écart | `r18`, « 1 version(s) écartée(s) … (2026-07-01) » |
| la même au 31/07 | règle à 9 %, aucune écartée | `r9`, mention « Règle en vigueur au 2026-07-31 » |
| bascule | 30/06 → 18 % · **01/07 → 9 %** | conforme |
| registre sans date, avec ou sans paramètre | même règle | identique, aucune mention « en vigueur au » |
| aucune règle en vigueur | la plus proche, `indicativeOnly` | conforme |
| seed (aucune date) au 30/06/2026 | 18 %, comportement d'avant | conforme |
| `generateTvaDeclaration` juillet 2026 | la règle du 01/07 calcule, et la déclaration la **nomme** | `source` de la ligne « TVA collectée » = source de la règle de juillet |
| règle prenant effet au 01/09 | juillet garde la règle générique | `source` = source du registre (OTR) |

> Pourquoi la **source** et pas le montant : la TVA due se lit sur les comptes
> 443/445, elle ne bouge pas avec le taux. Ce que la déclaration porte de la règle
> retenue, c'est la source recopiée sur chaque ligne — c'est donc elle qui prouve
> l'effet par date, pas un écart de centimes inexistant.

## Gardes

Paramètre `dateEffet` retiré de l'appel TVA de `generateTvaDeclaration` →
**2 rouges** (la déclaration de juillet, et la garde de source) · restauré → 8/8.

## Vérifications

`tsc --noEmit` 0 · `vitest` **1743/1743** (162 fichiers) · `npm run verify` vert ·
build 13,03 s / 2 633,40 kB (gzip 747,93) · `audit:dead` **984 / 840 / 105 / 0 / 0**
(aucun nouvel export : `reglesEnVigueurAu` est **interne**) · `audit:aria` **0** ·
`audit:tables` **0**.

## Reste

- pas d'**édition** de la date d'effet depuis l'écran du moteur réglementaire ;
- le registre de démonstration ne porte **aucune** date (`effectiveFrom` absent
  partout) : la démonstration ne *montre* donc pas encore une bascule de taux ;
- l'effet par date n'est branché que là où une date est connue (TVA par période,
  IS par exercice) ; les échéances et la paie ne consultent pas encore le registre ;
- les taux restent ceux du seed, `verified: false` (section 5 du registre).
