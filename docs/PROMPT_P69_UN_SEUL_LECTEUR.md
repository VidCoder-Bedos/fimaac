# P69 — Une balance, deux lecteurs : un seul jugement sur un montant

> Prompt archivé avant exécution, 28/11/2026. Lot P69.

## Le constat

Le registre (point 22) s'arrêtait sur une phrase : « Reste : brancher le même
lecteur sur l'import de balance des **écritures** (`balanceImport`) pour n'avoir
qu'un seul code. » Mesure faite sur le code :

| Lecteur | Rôle | Montants |
|---|---|---|
| `balanceImport.ts` | onglet *État fourni* (balance N seule), CSV/TSV | `parseAmount` → `number \| null` |
| `balance6.ts` | onglet *Balance 6 colonnes* (N et N-1) | `parseAmount` → `{value, ok}` |

Deux `normalizeHeader` identiques au caractère près, deux `parseAmount` qui ne
jugent pas pareil — et le même mot dans les deux fichiers. Mesuré :

| Cellule | `balanceImport` | `balance6` |
|---|---|---|
| `500 000 D` | **`null`** | **500 000** |
| `3 000 Cr` | **`null`** | **3 000** |
| `12,345` | 12 345 | **12** |

Conséquence, sur un fichier « Compte · Libellé · Débit · Crédit » dont les
montants portent leur sens (`500 000 D`, `500 000 C`) : `balanceImport` rend
**`ok: false` et zéro ligne** — l'écran annonce « aucun compte exploitable »
alors que `balance6` lit parfaitement les deux comptes. Et une balance 6 colonnes
qui écrit `12,345` perd **12 333 FCFA** par ligne, en silence.

## La décision

**Un seul jugement sur un montant.** `balanceImport.ts` garde l'unique
implémentation (`parseAmount` : monnaie, puis suffixe de sens `D`/`C`/`Dr`/`Cr`,
puis signe et séparateurs) et l'unique `normalizeHeader` ; `balance6.ts` les
**importe** et n'en garde qu'un adaptateur (`{value, ok}`, arrondi au franc, une
cellule vide n'est pas une erreur). Le suffixe `D`/`C` **porte le sens, pas le
signe** : il est retiré, la valeur reste positive (`3 000 Cr` = 3 000 au crédit).

Les deux lecteurs restent deux **entrées** — une balance N seule, une balance
N et N-1 — ils ne doivent plus être deux **règles**.

## Le garde-fou

`balanceLectureUnique.test.ts` :

1. table de montants : les deux lecteurs donnent le même franc (ou refusent tous
   les deux) ;
2. même grille lue par les deux → mêmes comptes, mêmes totaux N ;
3. garde **anti-duplication sur le source** : `balance6.ts` ne doit plus
   contenir de normalisation d'en-tête (`normalize("NFD")`) ni de choix de
   séparateur (`lastIndexOf(",")`) — une seconde implémentation ne peut pas
   revenir sans faire échouer un test ;
4. non-régression des deux bugs mesurés : `500 000 D` lu des deux côtés,
   `12,345` = **12 345** des deux côtés.

## Critères d'acceptation

- `500 000 D`, `500,00 C`, `3 000 Cr` : lus **500 000**, **500**, **3 000** par
  les deux lecteurs ; `12 000 USD` reste **12 000** (la monnaie est retirée
  avant le suffixe, sinon le `D` de `USD` serait pris pour un « débit ») ;
- `12,345` → **12 345** des deux côtés ; `12 345,67` → exact côté
  `balanceImport`, **12 346** côté `balance6` (arrondi au franc, assumé) ;
- grille « Compte · Libellé · Débit · Crédit » avec suffixes : `balanceImport`
  ne rend plus `ok: false` ;
- `balanceImport` : `""` reste `null` ; `balance6` : cellule vide = `{0, true}` ;
- les 8 tests de `balance6` et les 10 de `balanceImport` passent sans retouche
  (sauf justification écrite) ;
- dossier de démonstration inchangé (TVA 2 473 332, IS dû 201 900, actif =
  passif 27 960 921).

## Les mesures

Avant / après, cellule par cellule :

| Cellule | `balanceImport` avant | `balance6` avant | Les deux après |
|---|---|---|---|
| `500 000 D` | **`null`** (refus) | 500 000 | **500 000** |
| `500,00 C` | **`null`** | 500 | **500** |
| `3 000 Cr` | **`null`** | 3 000 | **3 000** |
| `12,345` | 12 345 | **12** | **12 345** |
| `12 000 USD` | 12 000 | 12 000 | **12 000** (la monnaie part avant le suffixe) |
| `12 345,67` | 12 345,67 | 12 346 | 12 345,67 / **12 346** (arrondi au franc, assumé) |
| `""` | `null` | `{0, true}` | idem — contrats distincts, écrits |

Grille « Compte · Libellé · Débit · Crédit » dont les montants portent leur sens
(`500 000 D`, `500 000 C`) : **avant**, `balanceImport` rendait `ok: false`,
**0 ligne**, et l'écran annonçait « aucun compte exploitable » ; **après**,
`ok: true`, **2 comptes**, Σ débit 500 000 = Σ crédit 500 000, écart **0** — et
`balance6` lit la même grille avec les mêmes totaux (vérifié sur deux
dispositions : Débit/Crédit, et SD/SC N et N-1).

Sur une balance 6 colonnes écrivant `12,345`, la perte silencieuse était de
**12 333 FCFA par ligne** ; elle est de **0**.

## Les vérifications

- `npx tsc --noEmit` : **0 erreur**.
- `npx vitest run` : **733/733** (71 fichiers, 7 nouveaux ; les 726 antérieurs
  passent sans retouche, y compris les 11 de `balance6` et les 14 de
  `balanceImport`).
- `npx vite build` : **12,93 s** (2 487,13 kB, −0,72 kB).
- `npm run check:conflicts` : propre.
- Dossier de démonstration inchangé : TVA 2 473 332, IS dû 201 900, crédit
  318 100, actif = passif 27 960 921.

## Ce qui reste ouvert

- **Le jugement est unique, la détection ne l'est pas encore.** `balance6`
  (`readHeader`, `classifyAmountHeader`) et `balanceImport` (`detectHeaderRow`,
  `detectColumnsByContent`) gardent **deux** détecteurs de colonnes : ils
  reconnaissent les mêmes en-têtes par deux chemins, et seule leur sortie a été
  vérifiée identique sur deux dispositions. Unifier la détection demande de
  réécrire les deux replis (positionnel d'un côté, par le contenu de l'autre) —
  un lot à part, avec les chiffres de la démonstration en jeu.
- **Le même montant se juge encore ailleurs** : `lastIndexOf(",")` apparaît
  dans **5** fichiers (`balanceImport`, `entryImport`, `format`, `importers`,
  `ocr`) et `normalize("NFD")` dans **5** autres. Le garde-fou de ce lot ne
  couvre que les deux lecteurs de balance : élargir le noyau à l'import
  d'écritures et à l'OCR est la suite logique.
- **Le suffixe de sens ne dit pas le côté** : `parseAmount` retire `D`/`C` et
  rend une valeur positive. Un fichier qui mélange `500 D` et `-500` dans la
  même colonne reste ambigu — la règle actuelle (signe prioritaire, suffixe
  ignoré) est écrite, pas devinée.
