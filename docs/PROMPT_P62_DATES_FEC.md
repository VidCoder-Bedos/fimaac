# P62 — Le FEC ne date que ce qui est daté

> Prompt archivé avant exécution, 28/11/2026. Lot P62.

## Le constat

La colonne **ValidDate** du FEC (date de validation, celle que l'administration
rapproche) était remplie avec `entry.updatedAt` — c'est-à-dire **la dernière
modification**. Une écriture validée en mars puis corrigée en septembre partait
donc datée de septembre : une date fausse dans un fichier opposable, et le
contrôle le reconnaissait à demi-mot (« aucune date de validation dédiée n'est
stockée »). La colonne **DateLet** restait vide, toujours, sans que le produit
distingue « rien à dater » de « je ne sais pas dater ».

Or les deux informations existent **quelque part** : `setEntryStatus` fixe
`validatorId` et l'audit chaîné garde l'horodatage de `ENTRY_STATUS … → validated`,
comme il garde `LETTER … N ligne(s) lettrées : A`. Le produit ne les lisait pas.

## La décision

Trois règles, dans cet ordre :

1. **Une date de validation s'écrit au moment où elle se produit.** Nouveau champ
   `JournalEntry.validatedAt`, posé par les trois chemins qui valident
   (`setEntryStatus`, `updateEntry`, `counterEntry`) et **effacé** si l'écriture
   quitte l'état validé — une date de validation qui survit à un rejet est un
   mensonge de plus.
2. **L'historique se relit, il ne s'invente pas.** Pour les écritures antérieures
   au champ, la date se déduit de la **trace d'audit** (`ENTRY_STATUS` dont le
   détail finit par `→ validated`). Si aucune trace n'existe (écriture importée
   telle quelle), la colonne reste **vide** et le contrôle dit combien.
   `updatedAt` n'est plus jamais utilisé comme substitut.
3. **Une date de lettrage n'est exportée que si elle est certaine.** L'audit de
   lettrage porte sur un **code** (`LETTER`, détail « N ligne(s) lettrées : A »),
   pas sur des lignes. Un code dont la trace est **unique** dans le dossier date
   ses lignes ; un code tracé plusieurs fois (réutilisation inter-comptes,
   historique) ne date rien — le code part, la date reste vide, et le contrôle
   sépare « datées » de « sans date ». Aucune date n'est extrapolée.

## Le livré

- `src/lib/types.ts` : `validatedAt?: string | null` sur `JournalEntry`.
- `src/lib/actions.ts` : les trois chemins de validation posent/effacent la date.
- `src/lib/fecDates.ts` : `resolveValidationDates`, `resolveLetteringDates`
  (pures, sans effet de bord).
- `src/lib/fec.ts` : `buildFec(..., auditLogs)` ; `ValidDate` = date résolue ou
  vide ; `DateLet` = date certaine ou vide ; deux contrôles **mesurés** à la place
  des deux aveux.
- `src/lib/ledger.ts` et `src/pages/Financials.tsx` : passent `db.auditLogs`.
- `src/lib/seed.ts` : les écritures de démonstration validées portent leur
  `validatedAt` (fixture datée, pas une déduction).
- `src/lib/__tests__/fecDates.test.ts` + mise à jour de `fec.test.ts`.

## Les mesures

- écriture `validatedAt = 2026-03-06`, `updatedAt = 2026-09-30` → `ValidDate`
  **20260306** (et non 20260930).
- écriture sans `validatedAt` mais avec la trace `ENTRY_STATUS … → validated` du
  2026-03-06 → `ValidDate` **20260306**, contrôle `ok`.
- deux validations (2026-02-01 puis 2026-04-20) → la **plus récente** retenue :
  **20260420**.
- écriture sans aucune trace → `ValidDate` **vide**, contrôle `warning`
  « 1 sans trace … plutôt que d'exporter la date de dernière modification ».
- trace `ENTRY_STATUS … → draft` ou `UPDATE_ENTRY` → **aucune** date (une
  modification n'est pas une validation).
- lettrage `A` tracé une fois → `DateLet` **20260504**, contrôle `ok` ; code `A`
  tracé deux fois → `DateLet` **vide**, `warning` « 1 sans date », code listé
  comme ambigu.
- aucune ligne lettrée → contrôle de lettrage **ok** (« rien à dater »), plus
  d'avertissement permanent.
- geste réel : `setEntryStatus(rejected)` → `validatedAt` **null** ;
  `setEntryStatus(validated)` → date du jour, et l'audit garde les deux traces.
- dossier de démonstration : **102 écritures**, **281 lignes**, débit
  **80 951 571,00**, `validDate` **102/102 ok**, lettrage **ok** — le FEC passe
  de **2 avertissements à 0**.

## Les vérifications

- `npx tsc --noEmit` : **0 erreur**.
- `npx vitest run` : **664/664** (64 fichiers, 11 nouveaux dans
  `fecDates.test.ts` ; un test de `fec.test.ts` mis à jour parce qu'il
  constatait l'ancien mensonge).
- `npx vite build` : **14,87 s**.
- `npm run check:conflicts` : propre.
- Dossier de démonstration inchangé : TVA 2 473 332, IS dû 201 900, crédit
  318 100, actif = passif 27 960 921, FEC 80 951 571,00.

## Critères d'acceptation

- écriture validée par l'action → `ValidDate` = jour de validation, même si
  `updatedAt` est plus tardif ;
- écriture sans trace → `ValidDate` **vide** (jamais `updatedAt`), comptée « sans
  trace » ;
- lettrage unique → `DateLet` renseignée ; code réutilisé → vide et compté ;
- aucune ligne lettrée → contrôle de lettrage **ok** (pas d'alerte inutile) ;
- dossier de démonstration : 67/67 écritures datées, contrôle `validDate` **ok**,
  chiffres inchangés (TVA 2 473 332, IS dû 201 900, actif = passif 27 960 921).

## Ce qui reste ouvert

- Les **contrepassations antérieures au champ** n'ont pas de trace `VALIDATE_ENTRY`
  si elles ont été importées : leur `ValidDate` reste vide, et le contrôle les
  compte. C'est le comportement voulu.
- L'audit de lettrage ne porte pas les **lignes** lettrées, seulement le code :
  un code réutilisé reste indatable tant que `letterLines` n'écrit pas les
  identifiants de ligne dans la trace (évolution de format d'audit, donc à faire
  avec une version de schéma).
- La date de lettrage exportée est celle du **geste** de lettrage, pas la date
  comptable de rapprochement : le FEC attend le lettrage, c'est ce qu'on écrit.
