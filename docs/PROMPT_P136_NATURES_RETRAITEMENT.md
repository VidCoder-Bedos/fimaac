# P136 — Une nature sans compte ne se calcule pas : elle se déclare

> Referme la dette de la P61 : « les **charges non justifiées** n'ont aucun compte
> dédié ». C'était vrai, et ce n'était pas un oubli de plan comptable.

## Le défaut, mesuré

Une charge non justifiée n'est pas un compte : c'est une **qualification** — une
dépense qui existe au 6xx et dont la pièce manque. Conséquences dans le produit :

- le moteur de propositions (`taxSuggestions.ts`) ne pouvait pas la voir, puisque
  ses règles cherchent des **préfixes de comptes** ;
- le formulaire « retraitement » acceptait n'importe quel libellé libre, sans
  dire de quelle nature il s'agissait, ni exiger la pièce manquante : on pouvait
  réintégrer « charges non justifiées » **sans nommer une seule charge** ;
- la liasse et la déclaration héritaient de ce montant anonyme.

## La règle

> **Une nature sans compte ne se calcule pas : elle se déclare — et elle nomme ce
> qui manque.**

Deux origines, un seul catalogue :

| Origine | Comportement |
|---|---|
| `compte` (pénalités 647x, dons 6582/6583/835, jetons 6581) | **proposée** par la balance ; rien n'est enregistré sans un clic |
| `declaree` (charges non justifiées) | **déclarée** par le fiscaliste ; libellé, montant **et référence** obligatoires |

Sans référence, « charge non justifiée » n'est qu'une affirmation : le formulaire
refuse, avec la raison écrite à l'écran.

## Livré

- `src/lib/naturesRetraitement.ts` (nouveau, pur) — `NATURES_RETRAITEMENT`
  (4 natures, identifiants stables), `natureRetraitement`, `validerDeclaration`
  (trois refus nommés : nature inconnue, libellé vide, montant non positif,
  référence manquante là où elle est exigée) ; `NatureRetraitement` et
  `DeclarationRetraitement` **internes**.
- `src/lib/taxSuggestions.ts` — les règles « par compte » **lisent le catalogue**
  (`NATURES_RETRAITEMENT.filter(n => n.origine === "compte")`) : une seule source,
  plus de copie. `SUGGESTION_RULES` disparaît.
- `src/pages/Tax.tsx` — champ « Nature » (catalogue + « Libre »), préremplissage du
  type, du libellé et de la référence, `required` sur la référence quand la nature
  l'exige, `hint` qui porte la raison, et validation avant `addTaxAdjustment`.
- `src/lib/__tests__/naturesRetraitement.test.ts` — 14 tests.

## Mesures

- Catalogue : `penalites`, `dons`, `jetons` ont des comptes ; `charges-non-justifiees`
  n'en a **aucun**, est une réintégration, et sa référence est **exigée**.
- Déclaration complète → `{ ok: true }` ; référence `"   "` → refus « Référence
  requise… » ; libellé vide → refus ; montant `0`, négatif, `NaN` → refus ; nature
  `"libre"` → refus « Nature de retraitement inconnue » ; nature à compte sans
  référence → acceptée.
- Les propositions ne contiennent **jamais** `charges-non-justifiees/…` : une
  balance de pénalités ne propose que `penalites/2026`.
- Garde vérifiée **en échec** : exigence de référence neutralisée, refus du montant
  nul retiré et `required` de l'écran retiré → **3 tests** tombent ; restauré → 14/14.

## Cycle

`tsc` 0 · `vitest` **1409/1409** (131 fichiers, 14 nouveaux) · build 10,00 s /
2 585,16 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne**
(924 exports, 103 de test seul) · `audit:aria` **0** (240 contrôles — le nouveau
`select` a son nom, 295 boutons).

## Reste

- La déclaration n'est pas **rattachée aux écritures** concernées : elle porte un
  montant et une référence, pas la liste des lignes 6xx dont la pièce manque.
- Aucune nature de ce catalogue n'a de **plafond** (les dons ont des limites
  légales) : la limite reste à la main du fiscaliste.
- Le cas « charges non justifiées » n'est pas alimenté par la démonstration : il
  faut une pièce réelle pour l'illustrer, et on n'en invente pas.
