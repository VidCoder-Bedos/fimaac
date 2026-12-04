# P175 — La dette des gestes muets se solde, et une trace non scellée se voit

> Reste laissé par la P174 : « **13 gestes restent muets**, nommés dans le
> script ». Ce lot en trace huit, et en garde deux qui n'ont pas à l'être.

## Le défaut, mesuré

La P174 avait branché une garde (`npm run audit:trace`) et laissé **13**
exemptions motivées. Deux d'entre elles n'étaient pas des dettes mais des
constats (« état de lecture personnel », « l'écriture est déjà tracée par
`addEntry` ») ; les onze autres étaient de vraies dettes, dont :

| Geste | Ce qu'il écrivait sans trace |
|---|---|
| `addRequestMessage` | un message du portail client |
| `addRequestAttachment` | une pièce jointe à une demande |
| `deleteDocumentRequest` | la suppression d'une demande de pièce |
| `addPermanentDoc` / `deletePermanentDoc` | les pièces permanentes du dossier |
| `deleteFSSession` | la suppression d'un jeu d'états financiers |
| `updatePayrollConfig` | les paramètres de paie du cabinet |
| `resolveCompliance` | la clôture d'un contrôle de conformité |

Et un cas plus grave, trouvé en lisant `updatePlanPrice` : ce geste **écrivait**
une trace, mais **à la main**, sans passer par `audit()`.

```
updatePlanPrice("standard", 25000)
  → auditLogs[0] = { action: "PLAN_PRICE_UPDATE", hash: null, seq: null }
  → verifyAuditChain : unsealed 6 → 7
```

Une trace non scellée, c'est-à-dire **non chaînée** : elle peut être modifiée
dans le stockage local sans que la vérification de la P14 s'en aperçoive. Le
journal avait donc, au milieu de traces chaînées, une ligne que personne ne
pouvait défendre.

## La règle

> **Un geste écrit par `audit()` ou n'écrit pas de trace — jamais une trace
> fabriquée à la main.**

- les huit gestes ci-dessus passent par `audit()`, avec l'objet nommé (numéro de
  la demande, nom de la pièce, libellé de la session) ;
- `updatePlanPrice` cesse d'écrire son log à la main : il passe par `audit()`,
  donc il est **scellé** (`seq` + `hash`), et sa trace porte l'ancien tarif en
  `before` ;
- `audit()` accepte un `before` optionnel — la trace d'un changement de prix
  peut enfin dire les deux valeurs au lieu d'une ;
- un geste sans effet ne trace rien (`resolveCompliance` sur un contrôle déjà
  résolu, `patch` de paie vide) ;
- les **quatre** exemptions qui restent sont des constats, pas des dettes.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/actions.ts` | 8 gestes tracés + `updatePlanPrice` scellé ; `audit(…, after, before?)` |
| `scripts/audit-trace.mjs` | exemptions 13 → **4** |
| `src/lib/auditLibelles.ts` | nouvelles actions et entités en français |
| `src/lib/__tests__/traceGeste.test.ts` | tests du portail, des pièces permanentes, de la paie, de la conformité et du **scellement** du prix |

## Mesures attendues

| Cas | Attendu |
|---|---|
| message du portail | 1 trace `CLIENT_REQ_MESSAGE` nommant la demande |
| pièce jointe | 1 trace `CLIENT_REQ_ATTACHMENT` |
| demande supprimée | 1 trace `DOC_REQUEST_DELETE` |
| pièce permanente créée / supprimée | 1 trace chacune |
| paramètres de paie | 1 trace nommant les clés changées ; **0** si le patch est vide |
| contrôle déjà résolu | **0** trace |
| prix d'un plan | trace **scellée** (`seq` et `hash` non nuls), `before` = ancien tarif, et `verifyAuditChain` ne compte **aucune** non-scellée de plus |
| exemptions | **4**, toutes des constats |

## Gardes à exécuter en échec avant d'être vertes

- `audit()` retiré d'`addRequestMessage` → `audit:trace` en échec ;
- `updatePlanPrice` remis en écriture manuelle → test de scellement rouge ;
- `resolveCompliance` tracé même quand il ne fait rien → rouge sur le geste nul.
