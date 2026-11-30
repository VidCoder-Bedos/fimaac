# P86 — Un mois écrit en lettres n'est pas une date illisible

> Prompt archivé avant exécution, conformément au rythme de travail : on écrit la
> règle, puis on l'exécute sans redemander d'autorisation. Lot livré sur la base
> de la P85 (PR #100).

## Le constat

La P85 a rendu honnête la date **repérée mais impossible** (`32/13/2026` n'est plus
« lue »). La P71 avait déjà posé un lecteur unique, `date.ts`, et la P86 est sa
suite logique : le lecteur unique ne reconnaît **que des dates en chiffres**.

Or une facture française se date aussi souvent « le 15 mars 2026 » que
« 15/03/2026 ». Mesuré sur la base `d0e56fa` :

| Saisie | Avant la P86 |
|---|---|
| `parseDate("15 mars 2026")` | `null` |
| `parseDate("1er février 2026")` | `null` |
| `parseDate("15 sept. 26")` | `null` |
| `parseDate("le 31 décembre 2025")` | `null` |
| `parseDate("15/03/2026")` | `2026-03-15` |

Et sur une pièce lue par l'OCR (`Date : 15 mars 2026`) : le champ date sortait
`missing`, **aucun avertissement**, `readCount` à 2 — c'est-à-dire une pièce qui a
une date sous les yeux et qui n'en parle pas. Pire, `Date : 32 mars 2026` sortait
`missing` aussi : la P85 ne pouvait pas signaler une date en lettres, faute de la
**repérer**.

## La décision

> Un mois écrit en lettres est une date lisible ; une date qu'on ne sait pas
> composer reste refusée, jamais devinée.

Deux endroits, un seul jugement :

1. **`src/lib/date.ts`** — le lecteur unique apprend les mois français, pleins et
   abrégés, avec ou sans accents, majuscules comprises :
   `15 mars 2026`, `1er février 2026`, `15 FÉVR. 26`, `le 31 décembre 2025`,
   `15-sept-2026`, `15/mars/2026`. La date composée passe par `iso()`, donc
   `29 février 2025` et `32 mars 2026` sont refusés comme n'importe quelle date
   qui n'existe pas.
2. **`src/lib/ocr.ts`** — un motif de repérage pour la forme « Date : … » (et une
   forme nue « le 15 mars 2026 », confiance plus basse). Le repérage fait, la
   validation reste celle de `parseDate` : la P85 continue de s'appliquer, et
   `32 mars 2026` devient enfin **signalée** au lieu d'être silencieuse.

## Ce qui est reconnu, et ce qui ne l'est pas (liste complète)

Reconnu :

- jour `1`–`31`, suivi du suffixe `er`/`ère` facultatif (`1er`) ;
- nom de mois **français** plein (`janvier` … `décembre`), abrégé (`janv`, `févr`,
  `avr`, `juil`, `sept`, `oct`, `nov`, `déc`, `jan`, `fev`, `sep`), avec ou sans
  point final, avec ou sans accents, quelle que soit la casse ;
- séparateurs espace, tiret, point, barre oblique ;
- article `le` facultatif en tête ;
- année à 2 ou 4 chiffres (pivot 00–69 → 20xx, écrit une seule fois).

Refusé (et c'est voulu) :

- un mois **sans jour** (`mars 2026`) : on n'invente pas le quantième ;
- un nom de mois ambigu (`mar`, `jui`, `ju`) : `mars`/`mardi`, `juin`/`juillet` —
  deviner serait pire que refuser ;
- un mois **anglais** (`15 March 2026`) : le dossier est en français, et un
  vocabulaire de plus est un vocabulaire de plus à maintenir ;
- une date qui n'existe pas (`29 février 2025`, `32 mars 2026`).

## Périmètre

- `src/lib/date.ts` : table des mois non exportée (le compteur d'exports reste à
  0 mort), helper de normalisation interne, branche de lecture dans `parseDate`.
- `src/lib/ocr.ts` : deux motifs de repérage, commentaire de la P85 mis à jour.
- `src/lib/__tests__/dateLettres.test.ts` : nouveau fichier de tests.
- Effets attendus, sans une ligne de plus : l'import d'écritures
  (`parseImportDate`), le FEC (`fecDate`), l'OCR, la saisie — tous délèguent déjà
  à `parseDate`.

## Hors périmètre

- Les montants, les en-têtes de balance, le pivot 69/70 (autre point du registre).
- Les dates anglaises et les dates sans jour : refus documenté ci-dessus.
- Aucune confiance OCR intermédiaire (le motif « nu » porte simplement une
  confiance plus basse).

## Critères d'acceptation

1. `parseDate("15 mars 2026")` → `2026-03-15` ; `"1er février 2026"` →
   `2026-02-01` ; `"15 FÉVR. 26"` → `2026-02-15` ; `"le 31 décembre 2025"` →
   `2025-12-31`.
2. `"mars 2026"`, `"15 mar 2026"`, `"15 March 2026"`, `"32 mars 2026"`,
   `"29 février 2025"` → `null`.
3. OCR : `Date : 15 mars 2026` → champ `read`, valeur `2026-03-15`, aucun
   avertissement ; `Date : 32 mars 2026` → `unreadable`, confiance 0, texte brut
   conservé, avertissement « à saisir manuellement » (P85 intacte).
4. Import d'écritures : un CSV daté « 15 mars 2026 » sur trois lignes importe les
   **trois** lignes (avant : trois refus « Date illisible »).
5. FEC : `fecDate("15 mars 2026")` → `20260315`.
6. Une seule table de mois dans le code de lecture (garde-fou de test).
7. `tsc --noEmit`, `vitest run`, `vite build`, `check:conflicts` et
   `node scripts/dead-exports.mjs` (0 mort) passent.
