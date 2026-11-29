# PROMPT — Lot 44 : le pays du dossier, pas le pays codé en dur

> Prompt rédigé **avant** exécution, exécuté immédiatement.

## Contexte constaté

La P38 a introduit le pays du tiers et en a tiré un régime de TVA. Mais la
comparaison était **codée en dur** sur le Togo :

```ts
if (declared === PAYS_DEFAUT) return "national";   // PAYS_DEFAUT = "TG"
return PAR_CODE.get(declared)!.zone === "UEMOA" ? "intracommunautaire" : "import";
```

Deux défauts, tous deux silencieux :

1. un cabinet qui tient un dossier **sénégalais** voit ses fournisseurs
   sénégalais classés « étrangers » et ses fournisseurs togolais classés
   « nationaux » — l'exact inverse de la réalité ;
2. la zone `AUTRE` mélangeait l'Union européenne et le reste du monde : pour un
   dossier français, un achat en Chine serait devenu « intracommunautaire ».

Le registre (point 17) disait déjà que « la promesse espace OHADA n'est pas
tenue au-delà du Togo ». Voici la première moitié de la réponse : **le dossier
déclare son pays, et tout le reste en découle**.

## Spécification

| # | Exigence | Traduction |
|---|---|---|
| 1 | Le pays du dossier existe | `Company.country` (ISO 3166-1), lu par `paysDossierDe` (`TG` par défaut) |
| 2 | Le « national » se calcule | `regimeTvaTiers(tiers, paysDossier)` : même pays → national |
| 3 | L'« intracommunautaire » se calcule | même **espace fiscal** que le dossier → autoliquidation |
| 4 | Un espace par pays isolé | `espaceTva` : UEMOA, CEMAC, UE en blocs ; tout pays `AUTRE` forme son propre espace |
| 5 | Tout le reste suit | `tiersEtranger`, `achatsEtrangersSansAutoliquidation`, `ventilateVat({ paysDossier })`, fiche tiers, badge, phrase de régime |
| 6 | Le changement est tracé | action `setCompanyCountry`, audit `COMPANY_PAYS` : avant → après, nombre de tiers devenus étrangers |
| 7 | Un pays inconnu est refusé | pas de « pays du dossier » hors catalogue : refus explicite, rien ne bouge |

## Décisions

| Décision | Raison |
|---|---|
| Le pays du dossier est **une donnée de la société**, pas un réglage global | un cabinet multi-dossiers peut tenir un dossier togolais et un dossier sénégalais dans la même session. |
| `paysDossierDe` retombe sur le Togo pour un code hors catalogue | un dossier existant n'a pas de pays : le traiter comme « inconnu » rendrait tous ses tiers suspects. Le refus explicite est réservé à la **saisie**. |
| L'espace fiscal n'est pas la zone d'affichage | afficher « UE » dans le sélecteur est utile à l'utilisateur ; décider qu'un achat chinois est intracommunautaire pour un dossier français ne l'est pas. `espaceTva` sépare les deux usages. |
| Le sélecteur vit sur l'écran Fiscalité | c'est l'écran où la conséquence se lit (TVA, autoliquidation, contrôle des achats). Le mettre dans une page « société » l'aurait caché de ceux qui en ont besoin. |
| Changer le pays ne réécrit aucune écriture | on ne rejoue pas la comptabilité passée ; on change la **lecture** des achats et le contrôle le dit. |

## Fichiers touchés

`src/lib/pays.ts` (`Zone` étendue à `UE`, `espaceTva`, `paysDossierDe`,
régime et étrangèreté paramétrés) ·
`src/lib/types.ts` (`Company.country`) ·
`src/lib/autoliquidation.ts` (`achatsEtrangersSansAutoliquidation(..., paysDossier)`) ·
`src/lib/tvaVentilation.ts` (`params.paysDossier`) ·
`src/lib/actions.ts` (`setCompanyCountry`, audit `COMPANY_PAYS`, ventilation informée) ·
`src/pages/Tax.tsx` (sélecteur « Pays du dossier ») ·
`src/pages/Accounting.tsx` (fiche tiers : badge et régime lus avec le pays du dossier) ·
`src/lib/__tests__/pays.test.ts` (5 tests de plus).

## Vérifications attendues

`tsc` 0 erreur · `vitest` complet · build · `check:conflicts` · dossier de
démonstration inchangé (pays du dossier **TG**, contrôle `achatsEtrangers=ok`,
TVA nette **2 473 332**).
