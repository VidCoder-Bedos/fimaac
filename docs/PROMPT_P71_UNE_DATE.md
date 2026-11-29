# P71 — Une date, un seul lecteur

> Prompt archivé avant exécution, 28/11/2026. Lot P71.

## Le constat

La P70 a laissé sa suite écrite : « les dates ont trois lecteurs et méritent le
même lot ». Mesure faite, deux lecteurs — et ils ne reconnaissent pas la même
chose :

| Entrée | `entryImport.parseImportDate` | `fec.fecDate` |
|---|---|---|
| `2026-06-15` | `2026-06-15` | `20260615` |
| `2026-6-5` (ISO non remplie) | `2026-06-05` | **`""`** (date vide dans le FEC) |
| `15/06/2026` | `2026-06-15` | **`""`** |
| `46188` (série Excel) | **`null`** → ligne refusée | **`""`** |
| `15/06/26` (année à 2 chiffres) | **`null`** → ligne refusée | **`""`** |
| `31/02/2026` | `null` | `""` |

Conséquence mesurée sur un journal de **4 lignes** (2 pièces) dont les dates sont
celles qu'un export réel produit — `46188`, `15/06/26` : **3 lignes refusées**
« Date illisible, refusée, jamais devinée », **0 pièce importable**. L'utilisateur
est envoyé corriger un fichier qui est juste, parce que son tableur a écrit une
date comme un nombre. Et côté FEC, une date `2026-6-5` sort **vide**, sans un mot.

Second constat, trouvé en écrivant le test : l'en-tête **« N° pièce »** se
normalise en `npiece`, forme absente de la liste des en-têtes reconnus. Chaque
ligne devenait donc sa propre pièce, refusée ensuite comme « une seule ligne —
une écriture en compte deux au minimum ».

## La décision

**Une lecture, une forme canonique.** `src/lib/date.ts` porte `parseDate` :
tout ce qui est reconnu rend `AAAA-MM-JJ`, tout le reste rend `null` — jamais une
date devinée. Reconnaît : objet `Date`, **numéro de série Excel**, `AAAA-MM-JJ`
(rempli ou non), `AAAAMMJJ` (format FEC), ISO horodatée, `JJ/MM/AAAA` avec `-`,
`.` ou `/`, et **année à deux chiffres** (pivot écrit : 00–69 → 20xx, 70–99 →
19xx).

`entryImport.parseImportDate` et `fec.fecDate` y délèguent ; l'OCR normalise la
date lue sur une pièce avec la même fonction (et garde le texte brut si elle
n'est pas lisible, pour qu'un humain la corrige). Les refus restent des refus :
31 février, 30 février, mois 13, série Excel d'avant mars 1900 (la zone où Excel
compte un 29 février qui n'a jamais existé), texte libre.

L'en-tête `npiece` est ajouté aux en-têtes de pièce reconnus.

## Le garde-fou

`dateUnique.test.ts` : 13 formes d'entrée → ISO attendue ; 11 entrées fausses →
`null` ; les deux lecteurs du dossier répondent **la même chose** (et `fecDate`
= ISO sans tirets) ; le journal en série Excel / année à deux chiffres s'importe
(**2 écritures**, plus aucun « Date illisible ») ; garde sur le source : la
validation calendaire et l'époque Excel ne vivent que dans `date.ts`.

## Critères d'acceptation

- `46188` = **2026-06-15** (et `45658` = 2025-01-01, vérifié) ;
- `15/06/26` = **2026-06-15**, `15/06/99` = **1999-06-15** (pivot écrit) ;
- `2026-6-5` = **2026-06-05** et sort **20260605** du FEC (aujourd'hui vide) ;
- `31/02/2026`, `2026-02-30`, `2026-13-01`, `abc`, série 60 → **`null`** ;
- un journal dont les dates sont des séries Excel s'importe (2 pièces) ;
- les 743 tests passent, dont les 738 antérieurs (un seul ajusté, `fec.test`,
  avec justification) ;
- dossier de démonstration inchangé (TVA 2 473 332, IS dû 201 900, actif =
  passif 27 960 921).

## Les mesures

| Cas | Avant | Après |
|---|---|---|
| journal 4 lignes, dates `46188` / `15/06/26` | 3 lignes refusées, **0 pièce** | **0 refus de date**, **2 écritures**, dates `2026-06-15` |
| `fecDate("2026-6-5")` | `""` | `20260605` |
| `fecDate("05/03/2026")` | `""` | `20260305` |
| `parseDate(46188)` | — (n'existait pas) | `2026-06-15` |
| `parseDate("15/06/26")` | — | `2026-06-15` |
| `parseDate("31/02/2026")` | — | `null` |
| en-tête « N° pièce » | non reconnu → 1 pièce par ligne, **0 import** | reconnu → pièces regroupées |

## Les vérifications

- `npx tsc --noEmit` : **0 erreur**.
- `npx vitest run` : **743/743** (73 fichiers, 5 nouveaux ; un test ajusté :
  `fec.test` attendait `""` pour `05/03/2026`, comportement changé **et justifié**).
- `npx vite build` : **10,74 s** (2 486,32 kB, +0,55 kB).
- `npm run check:conflicts` : propre.
- Dossier de démonstration inchangé : TVA 2 473 332, IS dû 201 900, crédit
  318 100, actif = passif 27 960 921.

## Ce qui reste ouvert

- **Les dates françaises en lettres** (`15 juin 2026`) ne sont pas lues : le
  refus est explicite, mais un OCR de facture les produit souvent — lot à part,
  avec la liste des mois et la question des abréviations (`juil.`, `sept.`).
- **Le pivot des années à deux chiffres** (69/70) est une convention, pas une
  preuve : un dossier qui saisit `01/01/70` pour 2070 sera lu 1970.
- **L'OCR garde le texte brut** quand la date n'est pas lisible : c'est voulu
  (un humain corrige), mais l'écran ne dit pas encore *pourquoi* elle n'a pas
  été comprise.
- **La détection de colonnes de la balance** reste double (héritée de la P69),
  toujours ouverte.
