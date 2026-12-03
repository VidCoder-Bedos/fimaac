# P155 — Un audit qui ne peut pas échouer n'audite rien

> Reste de l'inventaire : « `audit:aria` / `audit:tables` pas branchés dans
> `npm run verify` / CI ». Mesure avant d'écrire.

## Le défaut, mesuré

| Constat | Vérification |
|---|---|
| `scripts/audit-aria.mjs` affichait son rapport puis **sortait toujours en 0** | `grep process.exit` → aucune occurrence |
| `scripts/dead-exports.mjs` idem | aucune occurrence |
| `scripts/audit-tables.mjs` sortait bien en 1 sur anomalie | `process.exit(anomalies.length === 0 ? 0 : 1)` |
| `npm run verify` = `check:conflicts && tsc --noEmit && vitest run && vite build` | **aucun** des trois audits |

Conséquence : un contrôle muet ou un export mort **passait une vérification
verte**. Les trois audits n'étaient des gardes que si un humain les lançait puis
lisait la sortie — la définition d'un rapport, pas d'une garde.

## La règle

> **Une garde échoue sur ce qu'elle dénonce, et la vérification l'exécute.**

- `audit:aria` échoue dès la première anomalie (contrôle muet, bouton muet,
  activation souris seule) ;
- `audit:dead` échoue sur les exports **morts** et les `export` **inutiles** ;
  les 105 exports de test seul restent comptés mais **ne font pas échouer** — ils
  sont vivants (décision P106) ;
- `npm run verify` exécute les trois audits **avant** Vitest : une garde qui coûte
  3 s doit arrêter la vérification avant les 2 minutes de tests ;
- les trois scripts acceptent `--dir <racine>` : la sortie en échec se **prouve**
  sur un dépôt fabriqué, au lieu de constater un zéro sur le dépôt réel.

## Livré

| Fichier | Rôle |
|---|---|
| `scripts/audit-aria.mjs` | `process.exit(1)` + résumé sur `stderr` ; `--dir` |
| `scripts/dead-exports.mjs` | `process.exit(1)` si `mort > 0` ou `interne > 0` ; `--dir` |
| `scripts/audit-tables.mjs` | `--dir` (les deux autres acceptaient déjà la racine) |
| `package.json` | `verify` = conflits → `tsc` → **audit:dead → audit:aria → audit:tables** → `vitest run` → `vite build` |
| `src/lib/__tests__/auditsEchouent.test.ts` (nouveau) | 6 tests : `verify` branché et ordonné, zéro sur le dépôt réel, **trois échecs prouvés** sur dépôt fabriqué, un dépôt propre qui sort en 0 |

## Mesures

- dépôt réel : `audit-aria` **0** (250 contrôles, 304 boutons, 8 images) ·
  `audit:dead` **964 exports, 820 vivants, 105 de test seul, 0 inutile, 0 mort** ·
  `audit:tables` **0 anomalie** — et les trois sortent en **0** ;
- dépôt fabriqué avec `<input value="x" />` nu → `audit-aria` **exit 1** ;
- dépôt fabriqué avec `export function jamaisUtilisee()` → `audit:dead` **exit 1**
  (`1 export(s) mort(s), 0 export(s) inutile(s)`) ;
- dépôt fabriqué avec `<table>` sans nom → `audit:tables` **exit 1**
  (`Anomalies : 1`) ;
- dépôt fabriqué propre (tableau nommé, en-tête à portée) → **exit 0** : l'échec
  vient bien du défaut, pas du lancement ;
- `npm run verify` complet : conflits, `tsc` 0, trois audits à 0, **1631/1631**
  tests (149 fichiers), build 12,27 s / 2 614,78 kB (gzip 742,48).

## Gardes exécutées en échec

| Injection | Rouges |
|---|---|
| retour à « sortir en 0 » dans `audit-aria` **et** `dead-exports`, `audit:aria` retiré de `verify` | **3** |
| restauration | **6/6** |

## Reste

- **pas de CI** : la garde est dans `npm run verify`, exécutée par un humain ou un
  script local — aucun workflow ne la lance sur une PR ;
- `audit:dead` lit les exports **au texte** : une chaîne de test qui contient
  `export function …` est comptée comme une déclaration (les fixtures de ce lot
  composent le mot `export` pour cette raison) ;
- `audit:tables` et `audit:aria` n'auditent que `src`, pas `scripts` ni `docs` ;
- le plafond des 105 exports de test seul reste vérifié par un test, pas par
  l'audit : `audit:dead` les compte sans les refuser.
