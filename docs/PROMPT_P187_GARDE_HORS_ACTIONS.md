# P187 — Aucun geste n'écrit hors du module d'actions, ou il est nommé

> Reste nommé par la P175 : « la garde `audit:trace` ne lit que
> `src/lib/actions.ts` ».

## Le défaut, mesuré

`scripts/audit-trace.mjs` ouvrait **un seul fichier** :

```js
const CHEMIN = join(racine, "src/lib/actions.ts");
```

Tout module ailleurs pouvait donc écrire dans l'état sans que la garde le voie.
Et deux modules le font déjà :

| Module | Gestes mutants | Tracés ? |
|---|---|---|
| `src/lib/actions.ts` | 106 | tracés ou exemptés (la garde le vérifiait) |
| `src/lib/auth.ts` | 4 | par `pushAudit` — **jamais vérifié** |
| `src/lib/store.ts` | définit `mutate` | — |

Une page ou un module neuf important `mutate` serait passé inaperçu : la dette
pouvait grandir hors du seul fichier surveillé.

## La règle

> **Un geste qui écrit dans l'état est dans `actions.ts`, ou il est nommé ici avec
> son motif — et dans les deux cas, il trace.**

- le script lit **tout `src/`** (`.ts` et `.tsx`, tests exclus) et repère les
  fichiers qui appellent `mutate(` ;
- `actions.ts` reste le lieu prévu ; les autres doivent figurer dans
  `MODULES_HORS_ACTIONS` avec un motif :
  - `src/lib/store.ts` — « le magasin lui-même : `mutate` y est défini, aucun geste de dossier » ;
  - `src/lib/auth.ts` — « session et inscription : gestes tracés par `pushAudit`, hors du dossier comptable » ;
- **chaque** fonction exportée de **chaque** module mutant doit appeler `audit(`
  ou `pushAudit(`, sinon elle est refusée (ou exemptée avec son motif) ;
- un module nommé qui n'appelle plus `mutate(` est une ligne de dette périmée,
  signalée sur le dépôt réel ;
- les tests (`__tests__`) ne sont pas des gestes.

## Livré

| Fichier | Rôle |
|---|---|
| `scripts/audit-trace.mjs` | lecture de tout `src/`, `MODULES_HORS_ACTIONS`, motifs, dette périmée |
| `src/lib/__tests__/traceHorsActions.test.ts` | 7 tests (dépôt réel + 5 fixtures) |

## Mesures attendues

| Cas | Attendu |
|---|---|
| dépôt réel | exit 0 · « Modules hors actions.ts : 2 (src/lib/auth.ts, src/lib/store.ts) » · **110** gestes mutants, **106** tracés, **4** exemptions |
| module mutant non nommé | exit 1 : « écrit dans l'état sans passer par actions.ts, et n'est pas nommé » |
| geste muet dans `auth.ts` | exit 1 : « src/lib/auth.ts:oubli — écrit dans le dossier sans laisser de trace » |
| geste tracé par `pushAudit` | accepté |
| écriture depuis une page `.tsx` | exit 1 |
| `mutate` dans un test | ignoré |
