# P43 — Une seule liquidation d'IS dans tout le produit

> Prompt exécuté tel quel. Ce document est le prompt **et** le compte rendu.

## Le constat

`src/lib/liasse.ts` portait sa **propre** liquidation :

```ts
// avant
const minimumPerception = roundDown(CA <= 2_000_000 ? 20_000 : CA / 100, -1);
const impotCalcule = resultatFiscal > 0 ? roundDown(resultatFiscal * 0.27, -1) : 0;
const impotDu = Math.max(minimumPerception, impotCalcule);
return { ..., creditReportable: Math.max(0, acomptes - impotDu) };
```

et `src/lib/fiscalite.ts` portait la **vraie** (`computeIsFiscal`) : même 27 %,
même minimum de perception, mais avec la base arrondie au millier, les
réintégrations/déductions, les **acomptes du 441** et le **crédit de l'exercice
précédent**. Deux implémentations de la même loi fiscale, qui divergeaient
silencieusement :

| Cas (résultat, CA, acomptes) | `liasse.ts` (avant) | `fiscalite.ts` (vérité) |
|---|---|---|
| −479 805, 20 190 000, 520 000 | dû 201 900, crédit 318 100 | dû 201 900, crédit 318 100 |
| 879 805, 12 000 000, 0 | 237 330 (pas d'arrondi de base) | 237 330 (base 879 000) |
| −479 805, 20 190 000, 100 000 + crédit 318 100 | crédit antérieur **ignoré** → dû 201 900 | dû couvert, crédit 216 200 |

Un utilisateur qui imprimait la liasse et générait la déclaration pouvait lire
deux « impôts dus » différents pour le même exercice. C'est exactement le défaut
que la P36 puis la P51 avaient corrigé **côté déclaration**, sans jamais toucher
au moteur de liasse.

## La décision

**Une seule liquidation dans le produit** : celle de `lib/fiscalite.ts`.
`computeLiquidationIS` garde son nom et la **forme** du classeur (H12/H14/H15/
H29/H30), mais elle ne recalcule plus rien — elle **délègue** :

```ts
export function computeLiquidationIS(resultatFiscal, acomptes = 0, chiffreAffaires = 0, creditAnterieur = 0) {
  const is = computeIsFiscal(resultatFiscal,
    { ...EMPTY_FISCAL_BASE, chiffreAffaires, acomptesImpot: acomptes },
    IS_PARAMS_DEFAUT, EMPTY_ADJUSTMENTS, { creditAnterieur });
  return { resultatFiscal, chiffreAffaires,
           minimumPerception: is.minimumPerception, impotCalcule: is.impotCalcule,
           impotDu: is.impotDu, acomptes: is.acomptes,
           resteAPayer: is.resteAPayer, creditReportable: is.creditReporte };
}
```

- Le 4ᵉ paramètre `creditAnterieur` est **optionnel** : les appelants existants
  ne changent pas de signature, mais peuvent désormais faire entrer le crédit
  de l'exercice précédent dans la liasse.
- `roundDown` local est **supprimé** : la liasse importe celui de `fiscalite.ts`
  (une seule définition d'`Excel ROUNDDOWN`, celle qui est testée).
- `EMPTY_FISCAL_BASE` est exporté par `fiscalite.ts` : calculer un impôt ne
  demande plus de fabriquer une base à la main.
- `computeResultatFiscal` et `computeLiquidationDP` sont **inchangés** dans leur
  logique ; ils héritent simplement du `roundDown` partagé.

## Les mesures

`src/lib/__tests__/liasseLiquidation.test.ts` (9 tests) verrouille l'égalité
avec `computeIsFiscal` sur une grille de cas :

- dossier de démonstration : minimum de perception **201 900**, IS calculé **0**,
  acomptes **520 000**, reste **0**, crédit reportable **318 100** ;
- CA **1 800 000** → forfait **20 000** ; CA **2 000 000** → forfait ; CA
  **2 000 001** → 1 % du CA ; un franc décide ;
- résultat **879 805** → base arrondie **879 000** → IS **237 330** ;
- crédit antérieur **318 100** avec 100 000 d'acomptes → reste **0**, crédit
  encore reportable **216 200** (jamais perdu) ;
- reste à payer **jamais négatif** (résultat 100 000, CA 3 000 000, acomptes
  5 000 000) ;
- exercice à zéro : le minimum forfaitaire **reste dû** (20 000) ;
- `computeResultatFiscal` : −479 805 + 120 000 − 40 000 → net −399 805 →
  arrondi **−399 000** (Excel ROUNDDOWN tronque vers zéro) ;
- déficits reportables consommés : 500 000 − 300 000 → **200 000** ;
- DP : barème et solde après seuil inchangés.

## Les vérifications

| Contrôle | Résultat |
|---|---|
| `tsc --noEmit` | 0 erreur |
| `vitest run` | **498/498** (45 fichiers, +9) |
| `npm run build` | 12,55 s |
| `check:conflicts` | 0 marqueur |
| Dossier de démonstration | inchangé — actif = passif 27 960 921, CA 20 190 000, résultat −479 805, IS dû 201 900, acomptes 520 000, crédit 318 100, FEC 102 écritures, TVA nette 2 473 332 |

## Ce qui reste

- La liasse **exportée** contient toujours le résultat comptable et l'IS dans
  l'état de liquidation, mais **pas de feuille « Liquidation »** dédiée : les
  montants (impôt dû, reste à payer, crédit reportable) sont calculés juste, ils
  ne sont simplement pas encore posés dans un onglet du classeur.
- Les **acomptes** ne sont pas relus automatiquement du compte 441 par la
  liasse : l'appelant doit les transmettre (la page Fiscalité, elle, les lit).
- Le barème **DP** n'est pas confirmé par un professionnel (`verified: false`),
  comme l'IS et l'IRPP.
