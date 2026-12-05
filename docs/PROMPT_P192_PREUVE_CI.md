# P192 — La CI garde la preuve de son échec

> Deux lots de suite (P189, P191) : `verify` rouge en CI, vert à la relance,
> **sans qu'une ligne change** — et **aucun journal lisible**.

## Le défaut, mesuré

| Lot | CI | Relance | Cause connue ? |
|---|---|---|---|
| P189 | rouge, 1m39s | verte, 1m11s | non (dormeurs de tests, trouvés après coup par la P190) |
| P191 | rouge, 1m28s | verte, 1m41s | **non** — le journal est illisible |

Le journal, lui, ne se récupère pas :

```text
$ gh run view 47513874536 --log-failed
failed to get run log: …  EOF
$ gh api …/actions/jobs/145654983649/logs
EOF
```

Résultat : deux fois, la question « pourquoi ? » est restée sans réponse et le
diagnostic s'est fait à l'aveugle en rejouant la même commande.

En creusant, une cause probable et mesurable : **le délai par défaut de Vitest
est 5 s par test**. Sur un runner partagé, un test qui lit 181 fichiers ou lance
un script Node peut le dépasser sans être faux.

Et la cause a fini par être **nommée**, non par le journal (illisible) mais par
l'annotation du check :

```text
src/lib/__tests__/auditsEchouent.test.ts:60
Error: Test timed out in 5000ms.
If this is a long-running test, pass a timeout value as the last argument or
configure it globally with "testTimeout".
```

Ce test lance **trois scripts Node** (`audit-aria`, `dead-exports`,
`audit-tables`) sur le dépôt réel : il est légitimement long, et le délai de 5 s
le condamnait au hasard selon la charge du runner.

## La règle

> **Une CI qui échoue doit pouvoir dire pourquoi — sinon on ne corrige que le
> symptôme.**

- la sortie de `verify` est recopiée dans `verify.log` par le workflow, avec
  `set -o pipefail` (sans lui, le code de sortie serait celui de `tee` : la CI
  serait verte sur un échec) ;
- en cas d'échec, `verify.log` part en **artefact** (`actions/upload-artifact`,
  `if: failure()`) — lisible même quand l'API des journaux ne répond pas ;
- le job est borné (`timeout-minutes: 15`) : un `verify` bloqué ne tient pas un
  runner six heures ;
- le délai d'un test passe de 5 s à **20 s** — assez pour un runner lent, trop
  court pour masquer une boucle infinie ;
- une garde (`preuveCi.test.ts`) tient les cinq points, et refuse le retour du
  `tee` sans `pipefail`.

## Portée de la PR

La P191 était déjà poussée sur la même branche et sa CI était rouge **pour cette
cause** : corriger sans fusionner aurait laissé `main` rouge. Les deux lots
partent donc dans la **même PR #207** — la P192 répare ce qui bloque la P191, et
le dit.

## Livré

| Fichier | Rôle |
|---|---|
| `.github/workflows/verify.yml` | `tee verify.log`, `pipefail`, artefact d'échec, `timeout-minutes` |
| `vite.config.ts` | `testTimeout` / `hookTimeout` à 20 s |
| `src/lib/__tests__/preuveCi.test.ts` | 5 tests |
| `src/lib/__tests__/chaineDeVerification.test.ts` | la garde de la P164 accepte la commande recopiée (et non plus la ligne exacte) |

## Mesures attendues

| Cas | Attendu |
|---|---|
| `verify` rouge | `verify.log` présent, artefact déposé |
| `tee` sans `pipefail` | refusé par la garde (la CI mentirait) |
| délai de test | ≥ 10 s et ≤ 60 s (lu dans `vite.config.ts`) |
| déclencheur | toujours `pull_request` + `npm ci` + `npm run verify` |

## Reste

- **la fusion n'est pas techniquement bloquée** : la protection de branche exige
  un droit d'administration que l'intégration n'a pas —
  `gh api repos/…/branches/main/protection` rend
  `403 Resource not accessible by integration`. Le contrôle reste humain.
- la CI reste **mono-OS, mono-Node** (P164) : un défaut propre à Windows ou à
  Node 18 ne serait pas vu ;
- pas de couverture mesurée (P155).
