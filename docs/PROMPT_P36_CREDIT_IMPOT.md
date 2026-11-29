# PROMPT — Lot 40 : le crédit d'impôt et les acomptes, ou pourquoi on payait deux fois

> Prompt rédigé **avant** exécution, exécuté immédiatement.

## Contexte constaté (registre, point 11, reste)

Le registre portait :

> Reste : **acomptes d'IS et crédit reportable** — la déclaration ignore le 441 ;
> les acomptes versés ne réduisent pas le solde, et un excédent n'est jamais
> reporté.

Le constat est plus grave qu'une imprécision d'affichage. Le jeu de démonstration
contient un **acompte d'IS de 520 000 FCFA déjà débité** (compte 441, écriture
« Acompte IS — 1re tranche », novembre). L'impôt liquidé de l'exercice est de
**201 900** (minimum de perception, résultat déficitaire). Or `generateIsDeclaration`
émettait `amount: is.impotDu`, c'est-à-dire **201 900 à payer** — alors que
520 000 ont déjà été versés. Un client qui suit la déclaration paie **deux fois**,
et les 318 100 d'excédent disparaissent sans jamais revenir.

Le classeur, lui, sait le faire : la feuille de liquidation porte H28
`SUM(H24:H27)` (acomptes), H29 `reste à payer`, H30 `crédit reportable`. Ces
formules existaient dans `liasse.ts` mais **n'étaient branchées nulle part** :
ni l'écran, ni la déclaration, ni le moteur ne les lisaient.

## Spécification

| # | Exigence | Traduction |
|---|---|---|
| 1 | Lire l'argent déjà versé | `FiscalBase.acomptesImpot` = solde **débiteur** du 441 (débit − crédit), alimenté par `fiscalBaseFromMoves` |
| 2 | Ne jamais payer deux fois | la déclaration porte `resteAPayer = max(0, IS dû − acomptes − crédit antérieur)` |
| 3 | Ne jamais perdre un excédent | `creditReporte = max(0, acomptes + crédit antérieur − IS dû)` |
| 4 | Chaîne d'un exercice à l'autre | le crédit de la déclaration N s'impute automatiquement sur la déclaration N+1, **une seule fois** |
| 5 | Rien de négatif | acomptes, crédit antérieur et reste sont plafonnés à 0 : un 441 créditeur est une dette, pas un acompte négatif |
| 6 | L'impôt dû reste l'impôt dû | `impotDu` (et donc `computeTax().montant`) ne bouge pas : la charge fiscale est une chose, la trésorerie une autre |
| 7 | Tout est lisible | breakdown enrichi de quatre lignes (acomptes, crédit N−1, reste, crédit N+1) et bandeau dédié sur la page Fiscalité |
| 8 | Le moteur suit | `computeLiquidationIS` honore ses acomptes (paramètre ou 441) et expose H29/H30 dans `LiquidationISResult` |

## Décisions

| Décision | Raison |
|---|---|
| `acomptesImpot` vit dans `FiscalBase` | c'est une donnée **comptable**, pas un paramètre de calcul : elle vient du grand livre, comme la TVA collectée. Toute autre base (écran, moteur, déclaration) en hérite sans plomberie. |
| La déclaration dit **le reste à payer** | un formulaire de paiement qui annonce l'impôt dû fait payer deux fois ; H29 est précisément la case « solde à verser ». |
| `impotDu` inchangé, `montant` de l'écran inchangé | la page Fiscalité affiche l'impôt **estimé** (201 900) et explique en dessous qu'il est couvert ; changer le chiffre phare casserait la lecture de la charge. |
| Le crédit antérieur se relit dans la déclaration précédente | c'est la seule trace persistée d'un crédit accepté ; le libellé du breakdown en est la clé, exportée en constante pour ne pas dupliquer une chaîne. |
| Le crédit s'impute **après** les acomptes | ordre du classeur : H28 puis H29/H30 ; l'inverse changerait le montant reporté. |
| Un `441` créditeur ne réduit pas l'impôt | un solde créditeur de 441 est une dette envers l'État, pas un versement : le plafond à 0 empêche un « acompte négatif » d'augmenter le reste à payer au-delà de l'impôt dû. |
| Le mode « simulation » du moteur accepte `acomptes` explicite | la liasse et les tests doivent pouvoir poser un montant sans écriture ; par défaut, on lit le 441. |

## Fichiers touchés

`src/lib/fiscalite.ts` (`acomptesImpot`, `IsOptions`, `IsComputation` étendu) ·
`src/lib/tax.ts` (`computeIS` avec options, breakdown + libellés exportés) ·
`src/lib/actions.ts` (`generateIsDeclaration` : reste à payer + chaîne du crédit + audit détaillé) ·
`src/lib/engine/fiscalite.ts` + `src/lib/engine/types.ts` (H29/H30 exposés) ·
`src/pages/Tax.tsx` (bandeaux « reste à payer » / « crédit reportable ») ·
`src/lib/__tests__/creditImpot.test.ts` (nouveau, 9 tests) ·
`src/lib/__tests__/declarations.test.ts` (contrat `amount`, chaîne N → N+1) ·
`src/lib/__tests__/fiscalite.test.ts`, `taxAdjustments.test.ts` (fixtures).

## Vérifications attendues

`tsc` 0 erreur · `vitest` complet · build · `check:conflicts` · dossier de
démonstration : IS dû **201 900**, acomptes **520 000**, reste **0**, crédit
reportable **318 100** ; TVA nette **2 473 332** inchangée.
