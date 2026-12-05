# P188 — Le seuil dont parle l'écran est celui que le calcul utilise

> Reste nommé par la P184 : « les paramètres P178 ne se voient pas dans la vue
> par code du registre ».

## Le défaut, mesuré

La P184 a groupé les règles par code et désigné la version en vigueur. La P178
avait posé deux paramètres fiscaux **sur la règle** (seuil de trimestrialité
27 bis, durée de report 27 ter). Or la vue par code n'en disait rien : on lisait
« TVA — TVA 18 % · 18 % … » sans voir que cette règle porte un seuil.

Et en regardant qui lit ces paramètres, une divergence plus grave :

```ts
// src/pages/Tax.tsx
const seuilTvaRegistre = db.taxRules.find((r) => r.code === "TVA")?.seuilTvaTrimestrielle;
```

Depuis la P179, `db.taxRules` peut contenir **plusieurs versions d'un même code**,
la plus ancienne en tête. `.find` rendait donc la **première**, pas celle en
vigueur :

| Registre | Ancienne lecture (`.find`) | Lecture juste |
|---|---|---|
| TVA v1 (2025) sans seuil, TVA v2 (2026) à 40 000 000 | « seuil par défaut » — le seuil du registre ignoré | 40 000 000 FCFA (règle du 2026-01-01) |
| TVA v1 à 30 000 000, TVA v2 à 40 000 000 | 30 000 000 — valeur périmée | 40 000 000 |

Pendant ce temps, la fenêtre de report d'IS (`fenetreDeficit.ts`, P180) avait sa
**propre** sélection : deux lectures du même registre, deux réponses possibles.

## La règle

> **Un paramètre fiscal se lit une fois, dans la version en vigueur.**

- `parametreEnVigueur(rules, parametre, dateMax)` : la version du **code porteur**
  la plus récemment datée qui porte le paramètre et dont la date d'effet est
  passée ; sinon le repli du code, nommé comme tel ;
- une version postérieure qui **ne dit rien** du paramètre ne l'efface pas : elle
  change autre chose (un taux), pas la valeur du registre ;
- `fenetreReportDepuisRegles` (IS) et l'écran de TVA lisent désormais **cette
  fonction**, plus leur propre sélection ;
- la vue par code affiche les paramètres du code, avec leur provenance —
  « seuil de trimestrialité : 40000000 FCFA (règle du 2026-01-01) » ou
  « (valeur par défaut, à confirmer) » — et, sur chaque ligne de version,
  `parametrePorte` : ce que **cette** version porte, ou rien.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/seuilsFiscaux.ts` | `parametreEnVigueur`, `parametresDuCode`, `phraseParametreEnVigueur`, `parametrePorte` |
| `src/lib/fenetreDeficit.ts` | la fenêtre IS passe par la lecture unique |
| `src/lib/registreParCode.ts` | `GroupeRegles.parametres` : phrases du code, à la date du jour |
| `src/pages/AdminPages.tsx` | paramètres sous la phrase de groupe, paramètre porté sur chaque version |
| `src/pages/Tax.tsx` | le seuil de périodicité vient de la version en vigueur |
| `src/lib/__tests__/parametreEnVigueur.test.ts` | 12 tests |

## Mesures attendues

| Cas | Attendu |
|---|---|
| aucune règle | repli nommé : 50 000 000 FCFA / 5 ans |
| deux versions datées portant le seuil | la plus récente l'emporte |
| version postérieure sans le champ | la valeur du registre tient (elle n'est pas effacée) |
| version à date d'effet future | ne compte pas encore ; compte le jour venu |
| seuil posé sur une règle IS | ignoré (le code porteur est TVA) |
| défaut mesuré de l'écran | `.find` rend `undefined`, `parametreEnVigueur` rend 40 000 000 (registre) |
| fenêtre IS | la même valeur que l'écran, même `regleId` |
| vue par code | phrase de paramètre sous le groupe, paramètre sur la version qui le porte |
