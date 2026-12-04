# P174 — Aucun geste ne se fait sans trace

> Reste ouvert par la P173, qui avait trouvé **une** action muette en mesurant :
> combien d'autres ?

## Le défaut, mesuré

`setTaskStatus` écrivait un statut sans laisser aucune trace (P173). La question
n'avait jamais été posée au dépôt entier. Mesure sur `src/lib/actions.ts`, en
lisant l'arbre syntaxique :

| Mesure | Valeur |
|---|---|
| fonctions exportées | 116 |
| dont appellent `mutate(` (elles écrivent dans le dossier) | **103** |
| dont appellent `audit(` | **77** |
| **muettes** (écrivent, ne tracent pas) | **26** |

Aucune garde ne pouvait le dire : la dette était invisible, et elle pouvait
grandir à chaque lot sans que rien ne proteste. Quinze lots ont ajouté des
traces au cas par cas ; aucun n'a posé la règle.

## La règle

> **Un geste qui écrit dans le dossier laisse une trace — ou il est exempté avec
> son motif, et l'exemption est vérifiée.**

- treize gestes sont **tracés** par ce lot, avec l'avant et l'après quand il y en
  a un (stock, échéance) et silence quand rien ne change ;
- les treize autres deviennent des **exemptions motivées** dans le script :
  « état de lecture personnel », « l'écriture est déjà tracée par `addEntry` »,
  ou « dette nommée » quand le geste reste muet ;
- `npm run audit:trace` sort en **échec** si un geste écrit sans trace et n'est
  pas exempté, si une exemption n'a pas de motif, si elle désigne une fonction
  **disparue**, ou si elle désigne une fonction qui **trace désormais** ;
  une dette nommée ne peut donc que diminuer ;
- la lecture se fait sur l'**arbre syntaxique** : un `audit(` en commentaire ne
  trace rien et ne doit pas tromper la garde ;
- le script est branché dans `verify`, donc dans la CI de chaque PR.

## Livré

| Fichier | Rôle |
|---|---|
| `scripts/audit-trace.mjs` | la garde : 103 gestes, 90 tracés, 13 exemptions motivées ; `--json`, `--racine`, `--exemptions-perimees` |
| `package.json` | `audit:trace` ajouté à `verify` |
| `src/lib/actions.ts` | 13 gestes tracés : `CREATE_JOURNAL`, `CREATE_MISSION`, `CREATE_TASK`, `CREATE_FIXED_ASSET`, `CREATE_STOCK_ITEM`, `ADJUST_STOCK`, `DELETE_STOCK_ITEM`, `TAX_DEADLINE_STATUS`, `DELETE_TEMPLATE`, `CREATE_RECON_RULE`, `DELETE_RECON_RULE`, `DOC_RECLASSIFY`, `DOC_POST` |
| `src/lib/auditLibelles.ts` | 13 actions et 5 entités en français |
| `src/lib/__tests__/traceGeste.test.ts` | 10 tests |

## Mesures

| Cas | Attendu | Obtenu |
|---|---|---|
| dépôt réel | sortie 0, compteurs dits | `103 / 90 / 13` |
| `gesteMuet` fabriqué | sortie 1, nommé | « gesteMuet — écrit … sans laisser de trace » |
| `audit(` en commentaire | sortie 1 | « gesteFaux » nommé |
| exemption périmée | sortie 1 | « exemption périmée » |
| mission créée | 1 trace, phrase française | « Mission « Révision 2026 » (révision) · échéance 2026-12-31 » |
| immobilisation | montant et durée | « Camion · 12000000 FCFA · 5 ans · acquise le 2026-03-01 » |
| stock | avant → après | « Sable : 10 → 15 (+5) », puis « 15 → 0 (-1000) » |
| stock inchangé | **0** trace | conforme |
| échéance déjà dans son état | **0** trace | conforme |

## Gardes exécutées en échec

- `audit(` retiré de `addMission` → `audit:trace` **1** et **2 rouges** ;
- `markNotificationRead` retirée des exemptions → `audit:trace` **1** ;
- restauré → 10/10 et sortie 0.

## Vérifications

`tsc --noEmit` 0 · `vitest` **1763/1763** (164 fichiers) · `npm run verify` vert ·
build 13,99 s / 2 636,63 kB (gzip 748,99) · `audit:dead` **988 / 844 / 105 / 0 / 0** ·
`audit:aria` **0** · `audit:tables` **0** · `audit:trace` **103 / 90 / 13**.

## Reste

- **13 gestes restent muets**, nommés dans le script : portail (message, pièce
  jointe, suppression de demande), pièces permanentes (2), session d'états
  financiers, paramètres de paie, décision de conformité, prix d'un plan, plus
  deux modèles d'écriture dont l'écriture est déjà tracée par `addEntry` ;
- la garde ne lit que `src/lib/actions.ts` : un `mutate` écrit dans `store.ts` ou
  dans le seed n'est pas vu ;
- une fixture de test qui contient `export function` trompe encore
  `audit:dead` (il lit les exports **au texte**) — la P174 a dû reconstruire le
  mot à l'exécution ; dette déjà nommée par la P156.
