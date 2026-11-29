# P49 — Le calendrier suit la périodicité TVA du dossier

> Prompt exécuté tel quel. Ce document est le prompt **et** le compte rendu.

## Le constat

La P48 a rendu la périodicité TVA **déclarative** : le dossier porte
`tvaPeriodicity`, la déclaration en découle. Le **calendrier**, lui, servait
toujours le catalogue :

```
OBLIGATION_CATALOG : TVA_MENSUELLE  periodicity "monthly"
generateObligationInstances → 12 échéances TVA par an, pour tout le monde
```

Un dossier trimestriel voyait donc onze échéances TVA qui n'existent pas, et son
échéance réelle — le 15 du mois suivant chaque trimestre — n'apparaissait nulle
part. Pire : la déclaration trimestrielle de la P48 et le calendrier ne
partageaient plus le même découpage.

## La décision

**Le catalogue reste la règle, le dossier décide de l'application.**

- `GenerationOptions.tvaPeriodicite` (défaut : mensuelle — aucun appelant
  existant ne change de comportement).
- `adaptObligationTva(def, periodicite)` : pour les codes **TVA_\***, en
  trimestriel, la définition devient `quarterly`, le libellé passe à
  « Déclaration TVA trimestrielle » et la description dit d'où vient la
  périodicité. **La définition du catalogue n'est jamais modifiée sur place**
  (testé : `tva.periodicity` reste `monthly`).
- Les autres obligations gardent leur rythme (CNSS, AMU, retenues…).
- L'écran Obligations passe `company.tvaPeriodicity` : le calendrier affiché est
  celui du dossier, pas celui du modèle.

## Les mesures

`obligationsTvaPeriodicite.test.ts` (9 tests) :

| Cas | Résultat |
|---|---|
| dossier mensuel | **≥ 20** échéances TVA sur l'année (deux obligations TVA × mois) |
| dossier trimestriel | **8** échéances TVA (2 × 4 trimestres), toutes au format `T1 2026` |
| échéances | `2026-01-15` (T4 2025), `2026-04-15`, `2026-07-15`, `2026-10-15` — égales à `computeQuarterlyDueDate` |
| libellés | « Déclaration TVA trimestrielle » ; **aucun** libellé « mensuelle » restant |
| autres obligations | CNSS identique dans les deux modes (rythme inchangé) |
| identifiants | aucun doublon, échéances triées |
| cohérence avec la déclaration | T1/T2/T3 : **même libellé et même échéance** que `resolveTvaPeriode` ; T4 2025 = `T4 2025` |
| adaptation | la définition du catalogue reste `monthly` ; un dossier non assujetti n'a **aucune** TVA dans les deux modes |

## Les vérifications

| Contrôle | Résultat |
|---|---|
| `tsc --noEmit` | 0 erreur |
| `vitest run` | **558/558** (51 fichiers, +9) |
| `npm run build` | 9,24 s |
| `check:conflicts` | 0 marqueur |
| Dossier de démonstration | inchangé (TVA annuelle 2 473 332, IS dû 201 900) |

## Ce qui reste

- Les échéances **déjà générées** dans un dossier ne sont pas recalculées
  rétroactivement quand la périodicité change : le calendrier est recalculé à
  l'affichage, pas réécrit dans l'historique.
- La bascule **automatique** mensuel → trimestriel selon le chiffre d'affaires
  n'existe toujours pas (seuil légal à confirmer par un professionnel).
- `TVA_TIERS` suit la périodicité du dossier mais garde son libellé d'origine,
  qui ne mentionne aucune périodicité.
