# PROMPT — Lot 42 : le pays du tiers, ou comment un achat étranger devient visible

> Prompt rédigé **avant** exécution, exécuté immédiatement.

## Contexte constaté (registres, points 9 et 17)

La P35 a livré l'autoliquidation, et a écrit sa propre limite :

> Reste : la **détection automatique** — elle exige le pays du tiers, que la base
> ne porte pas.

Le registre général répète la même racine sous un autre angle :

> **Mono-devise / mono-pays** — la promesse « espace OHADA » n'est pas tenue
> au-delà du Togo.

Aujourd'hui, la fiche tiers porte un nom, une ville, un NIF — **pas de pays**. Un
achat chez un fournisseur sénégalais est donc rigoureusement indistinguable d'un
achat à Lomé : la TVA autoliquidable n'est jamais réclamée, et rien ne signale
qu'un achat relevait d'une importation.

## Spécification

| # | Exigence | Traduction |
|---|---|---|
| 1 | La donnée existe | `ThirdParty.country` (ISO 3166-1 alpha-2), proposé dans la fiche client/fournisseur |
| 2 | Un catalogue, pas un champ libre | `src/lib/pays.ts` : pays, libellé, **zone** (UEMOA / CEMAC / AUTRE) |
| 3 | Un défaut qui ne fait pas peur | un tiers sans pays est **réputé togolais** : le passé ne devient pas étranger par surprise |
| 4 | Trois régimes explicites | `national` (TVA facturée), `intracommunautaire` (UEMOA → autoliquidation), `import` (hors zone → douane) |
| 5 | Une question, pas une écriture | le contrôle **signale** les achats étrangers sans code `AUTOLIQ` ; il ne comptabilise jamais à la place de l'utilisateur |
| 6 | Périmètre honnête | si les tiers ne sont pas fournis, le contrôle dit « non exécuté » plutôt que « ok » |
| 7 | Le changement de pays est tracé | passer un fournisseur de TG à SN change son régime de TVA : audit `TIER_PAYS` avec l'avant/après |

## Décisions

| Décision | Raison |
|---|---|
| Un code ISO, pas un nom de pays | un nom se saisit de vingt façons ; un code se compare, se teste et se traduit. |
| Absent = pays du dossier | les tiers existants n'ont pas de pays ; les déclarer étrangers d'office produirait des alertes fausses sur tout l'historique. |
| Un code **hors catalogue** est traité comme étranger | il a été saisi : ce n'est ni le pays du dossier, ni une zone connue. On ne suppose donc **pas** d'autoliquidation — on demande une vérification. |
| CEMAC ≠ UEMOA | le Cameroun est voisin, pas « intracommunautaire » : sa TVA relève de l'importation pour un assujetti togolais. Deux zones, deux traitements. |
| Le contrôle interroge, il n'impose pas | un achat étranger peut être exonéré, importé avec justificatif, ou déjà autoliquidé autrement. Bloquer serait faux ; se taire le serait davantage. |
| Le jeu de démonstration n'est **pas** modifié | y ajouter un fournisseur étranger ferait apparaître un avertissement que le dossier n'a pas provoqué. La détection est prouvée par les tests, pas par le seed. |
| `regimeTvaLabel` écrit la conséquence | l'utilisateur choisit un pays ; l'écran lui dit ce que ce choix entraîne pour la TVA. |

## Fichiers touchés

`src/lib/pays.ts` (nouveau : catalogue, zones, régimes, libellés) ·
`src/lib/types.ts` (`ThirdParty.country`) ·
`src/lib/autoliquidation.ts` (`achatsEtrangersSansAutoliquidation`, `AchatEtranger`) ·
`src/lib/tvaVentilation.ts` (paramètre `tiers`, `achatsEtrangers`, contrôle dédié) ·
`src/lib/actions.ts` (pays à la création, audit `TIER_PAYS` à la modification) ·
`src/pages/Accounting.tsx` (sélecteur de pays, régime en clair, badge sur la liste) ·
`src/pages/Tax.tsx` (les tiers du dossier alimentent la ventilation) ·
`src/lib/__tests__/pays.test.ts` (nouveau, 15 tests).

## Vérifications attendues

`tsc` 0 erreur · `vitest` complet · build · `check:conflicts` · dossier de
démonstration inchangé (TVA nette **2 473 332**, contrôle `achatsEtrangers=ok`,
0 fournisseur étranger sur les 3 tiers du seed).
