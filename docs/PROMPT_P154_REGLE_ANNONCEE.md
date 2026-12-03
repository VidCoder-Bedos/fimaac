# P154 — La règle qui calcule est celle qui est annoncée

> Reste du point 2 de l'inventaire : « versionner les règles réelles par régime ».
> Mesure avant d'écrire, pas d'hypothèse.

## Le défaut, mesuré

La P21 avait rendu la **portée** des règles honnête à l'écran : `resolveTaxRule`
dit quelle règle s'applique (régime déclaré, catégorie, ou règle générique
annoncée). Mais le **montant** ne passait pas par cette résolution :

| Fichier | Ligne (avant) | Effet mesuré |
|---|---|---|
| `src/lib/tax.ts` | `const rule = rules.find((r) => r.code === taxCode)` | **la première règle du tableau** portant le code calcule, quel que soit le régime, la catégorie ou la version |
| `src/lib/actions.ts` | `generateTvaDeclaration` / `generateIsDeclaration` : `resolveTaxRule(...)` sert de **garde** (`shouldCompute`), puis `computeTax(...)` recalcule avec la première règle | une déclaration peut porter le taux générique sous un en-tête « règle propre à la catégorie » |
| `src/lib/taxRegime.ts` | `exact[0]`, `generic[0]` | la version la plus **ancienne** du registre gagne sur la plus récente ; une version postérieure à l'exercice calcule l'exercice |

Mesure directe (test) : avec `[{IS générique 27 %}, {IS catégorie PME 25 %}]` et un
dossier déclaré PME, l'écran annonçait `pme` (25 %) et le calcul produisait **27 %**.

## La règle

> **Le montant vient de la règle annoncée, et de la version de l'exercice.**

- `computeTax` reçoit la règle résolue (`opts.rule`) ; sans elle, il garde son
  comportement historique (première du tableau), ce qui laisse les tests d'oracle
  intacts ;
- la résolution choisit, parmi les versions du même code, **la plus récente qui
  n'est pas postérieure à l'exercice** ; les versions futures sont **écartées** et
  nommées (`versionsEcartees`) ;
- une **version unique** n'est jamais écartée : la refuser bloquerait la
  déclaration d'un exercice antérieur au registre. Si le registre est en avance
  sur l'exercice, la plus ancienne version est retenue **et annoncée comme
  postérieure** (`indicativeOnly: true`, mention dans le message) ;
- un écran qui n'a pas d'impôt à calculer (régime exonéré, règle d'un autre
  régime) n'affiche plus de **détail chiffré** : le montant « — » restait
  au-dessus d'une ventilation avec des francs.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/taxRegime.ts` | `resolveTaxRule(rules, code, profile, exercise?)` : versions applicables, `versionsEcartees`, mention « postérieure » |
| `src/lib/tax.ts` | `computeTax` accepte `rule` et calcule avec elle |
| `src/lib/actions.ts` | `generateTvaDeclaration` (période et détail mensuel) et `generateIsDeclaration` passent la règle résolue pour l'exercice déclaré |
| `src/pages/Tax.tsx` | les scopes sont résolus **avant** les calculs et alimentent `computeTax` ; les ventilations disparaissent quand rien ne se calcule |
| `src/lib/__tests__/regleAnnoncee.test.ts` (nouveau) | 8 tests : démonstration cohérente, montant ≠ première du tableau, version de l'exercice, registre en avance, version unique, déclaration IS au taux de la catégorie, garde de source |

## Mesures

- démonstration : `TVA` → `rule-tva`, version `2026`, `versionsEcartees = []` ;
- `[{générique 27}, {PME 25}]` : annoncé `pme` → calculé **25 %** ; l'ancien chemin
  (`computeTax` sans `rule`) donne **27 %** — l'écart est le défaut ;
- versions `[v2025 20 %, v2026 30 %]` : exercice 2026 → `v2026` ; exercice 2025 →
  `v2025`, `versionsEcartees = ["2026"]` ;
- trois versions (dont `v2027`) → `v2026` retenue, `v2027` écartée ;
- registre `[v2027, v2028]` sur l'exercice 2026 → `v2027` retenue, message
  « postérieure à l'exercice 2026 », `versionsEcartees = ["2028"]` ;
- déclaration IS d'un dossier PME : `IS au taux de 20 %` présent, `27 %` absent, et
  l'impôt au taux de la catégorie est inférieur à l'impôt générique ;
- garde de source : les **5** appels `computeTax(` de `src/lib/actions.ts` et
  `src/pages/Tax.tsx` transmettent `rule` (nommément ou en raccourci).

## Gardes exécutées en échec

| Injection | Rouges |
|---|---|
| `computeTax` ignore `opts.rule` (retour à `rules.find`) | **2** (montant de la catégorie, déclaration IS) |
| aucune version écartée (filtre neutralisé) | **2** (version de l'exercice, registre en avance) |
| restauration | **8/8** |

## Vérifications

`tsc --noEmit` 0 erreur · `vitest` **1625/1625** (148 fichiers) · build 14,66 s /
2 614,78 kB (gzip 742,48) · `check:conflicts` propre · `audit:dead` **965 exports,
820 vivants, 105 de test seul, 0 interne, 0 mort** · `audit:aria` **0** (250
contrôles, 304 boutons) · `audit:tables` **0 anomalie**.

## Reste

- **aucune règle réelle n'est versionnée par régime** : la démonstration garde une
  règle générique par code (18 % TVA, 27 % IS, TSS à paramétrer). Saisir les taux
  OTR par régime est une **source externe**, pas une donnée à inventer (point 5 de
  l'inventaire : à confirmer par un professionnel) ;
- les règles sont lisibles mais **pas éditables** dans le Regulatory Engine : il
  faut passer par le code pour versionner une règle ;
- la TVA est résolue à l'année de la période, pas à sa date exacte : une règle qui
  change au 1er juillet ne se déclare pas encore par date d'effet ;
- `computeTax` sans `rule` reste possible (oracle de tests) : la garde de source ne
  couvre que `actions.ts` et `Tax.tsx`.
