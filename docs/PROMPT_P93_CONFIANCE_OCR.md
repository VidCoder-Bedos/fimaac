# P93 — Un champ lu à 50 % ne se présente pas comme lu

> Prompt archivé avant exécution. Lot livré sur la base de la P92 (PR #107).

## Le constat

L'extracteur de pièces déclare un champ `read` dès qu'un motif l'a repéré, quelle
que soit la confiance du motif. Or les motifs ne se valent pas :

| Motif | Confiance |
|---|---|
| `Date : 15/03/2026` (étiqueté, chiffres) | 85 |
| `TVA 18% : 90 000` | 85 |
| `n° FA-2026-014` (étiqueté) | 80 |
| `Désignation : …` | 60 |
| une date en chiffres **sans étiquette** | 55 |
| `Lomé, le 15 mars 2026` (date en lettres nue) | **50** |

Un champ lu par un motif à 50 % s'affiche exactement comme un champ lu à 85 % :
badge vert « Lu », aucune réserve. L'écran ne publie qu'une **moyenne** par
pièce (« confiance moyenne 79 % »), qui noie le champ faible au milieu des
autres — et cette moyenne elle-même ne compte que les champs `read`.

Conséquence concrète : une pièce dont la seule date est une date en lettres nue
sort « 3 donnée(s) lue(s) », sans un mot, et cette date part en comptabilité
avec la même autorité qu'une date étiquetée.

## La décision

> **Ce qu'on lit à moitié se dit à moitié.** Un champ repéré par un motif faible
> est **lu** (sa valeur est réelle, on ne la jette pas) mais il est présenté
> **à confirmer**, et la pièce le compte.

1. Nouveau statut `uncertain` — « lu, à confirmer ». Un seul seuil, nommé :
   `SEUIL_CONFIANCE = 70` (constante **interne** : la garde de la P91 interdit
   d'ajouter un export que seul un test lirait ; c'est la règle
   `statutDepuisConfiance` qui est exportée, et les données de démonstration
   l'emploient). `statutDepuisConfiance(conf)` rend `read`
   au-dessus, `uncertain` en dessous — et c'est la seule règle du produit : le
   lecteur de pièces **et** les données de démonstration l'emploient.
2. Les compteurs cessent d'être recopiés dans cinq moteurs : une seule fonction
   les calcule (`readCount`, `uncertainCount`, `unreadableCount`). Un champ
   `uncertain` n'est **pas** « illisible » — il était compté comme tel.
3. `readable` reste vrai si la pièce porte des données (`read + uncertain > 0`) :
   une pièce dont tous les champs sont à confirmer n'est pas une pièce vide.
4. Chaque champ à confirmer produit un **avertissement nommé** : « Date de la
   pièce : lu avec une confiance faible (50 %) — à confirmer. »
5. L'écran le dit trois fois plutôt qu'une : badge « À confirmer » sur le champ,
   compteur dans le diagnostic de la pièce, et le nombre de champs à confirmer
   dans la ligne d'audit.

## Périmètre

- `src/lib/ocr.ts` (statut `uncertain`, seuil, `statutDepuisConfiance`,
  compteurs uniques, avertissements), `src/lib/types.ts` (statut et
  `uncertainCount`), `src/lib/actions.ts` (`runOcr` : valeur conservée, moyenne
  honnête, audit nommé), `src/lib/seed.ts` (les données de démonstration suivent
  la même règle), `src/pages/Documents.tsx` (badge et compteur).
- Tests : `ocrConfiance.test.ts` (nouveau), `dateLettres.test.ts` (une attente
  change volontairement : la date en lettres nue passe en « à confirmer »).

## Hors périmètre

- Aucun motif ne change de confiance : la P93 ne fait que **dire** ce que les
  motifs valaient déjà.
- Pas de service OCR externe (les images restent `unreadable`).
- Pas de seuil réglable par dossier : 70 % est écrit ici, pas dans un écran.

## Critères d'acceptation

1. `statutDepuisConfiance(85)` = `"read"`, `statutDepuisConfiance(70)` =
   `"read"`, `statutDepuisConfiance(55)` = `"uncertain"`.
2. Une date en lettres nue (« Lomé, le 15 mars 2026 ») sort `uncertain` avec sa
   valeur `2026-03-15` : la valeur est conservée, la réserve est dite.
3. `readCount` ne compte pas les champs à confirmer ; `uncertainCount` les
   compte ; `unreadableCount` ne les compte plus comme illisibles.
4. Un avertissement nomme chaque champ à confirmer, avec sa confiance.
5. Les données de démonstration n'écrivent plus `read` sur un champ à faible
   confiance (même règle, un seul endroit).
6. L'écran Documents affiche le badge « À confirmer » et le compteur.
7. `tsc`, `vitest`, `vite build`, `check:conflicts`, `audit:dead` (0 mort,
   0 interne) et `audit:aria` (0 anomalie) passent.
