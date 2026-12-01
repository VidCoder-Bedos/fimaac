# P98 — Le dossier de démonstration ne s'ouvre pas sur des trous

## Constat
Le registre (point 18) laissait ce reste : « les **trous d'import** du seed
(ex. ACH 0106-0114) à expliquer pièce par pièce ».

Mesure faite avant correction, sur le dossier de démonstration semé par
`src/lib/seed.ts` :

| Journal | Pièces | Trous signalés |
|---|---|---|
| ACH | 22 | **65** |
| BAQ | 22 | **64** |
| PAI | 17 | **71** |
| VTE | 18 | **68** |
| ODV | 16 | **56** |
| IMM | 7 | **53** |

Cause, lue dans le code : `let seq = 100;` puis `seq += 1` à **chaque** écriture,
tous journaux confondus. Les numéros sont donc uniques globalement
(`ACH-0104`, puis `VTE-0105`, puis `BAQ-0106`…) mais **troués dans chaque
journal**, ce que le contrôle de numérotation — livré en PR #20 précisément pour
ce travail — signale à juste titre dans l'onglet Écritures.

Deux conséquences. Le produit se contredit : `nextEntryNumber` reprend « après le
plus grand numéro **du journal** », la règle est écrite et testée, et la
démonstration ne la respecte pas. Et le nouvel utilisateur apprend que des trous
de numérotation sont normaux — dans une application dont l'argument est la piste
d'audit.

## Décisions
1. **Le seed applique la règle du produit** : une séquence **par journal**,
   repartant de 1, formatée avec le code du journal (`ACH-0001`).
2. **Une pièce importée garde son numéro d'origine** (`AC-0001`, `VT-0001`,
   `OD-0001`, `BQ-0001`, `BQ-0002`, `SN-0001`) : c'est ce qui se passe dans un
   vrai dossier repris d'un autre logiciel, et cela ne crée aucun trou parce que
   chaque préfixe a sa série continue.
3. **Le contrôle reste strict** : on corrige la donnée, pas la règle. Aucune
   exemption n'est ajoutée à `auditNumbering`.
4. **Une garde permanente** : la suite vérifie que la démonstration sème
   **0** trou, **0** doublon, **0** numéro illisible, que chaque série générée
   commence à 1 et se suit — et elle rejoue l'ancien compteur global pour
   prouver qu'elle aurait échoué (plus de 300 trous).

## Périmètre
- `src/lib/seed.ts` (compteur par journal).
- `src/lib/__tests__/numerotationDemo.test.ts` (nouveau).

Hors périmètre : les 7 pièces « importées » gardent leur préfixe (décision
écrite) · aucune règle de numérotation modifiée · l'`periodId` unique du seed
(toutes les pièces pointent la première période alors que les dates s'étalent)
n'est **pas** traité ici : c'est un autre défaut, distinct, à mesurer avant.

## Critères d'acceptation
1. `auditNumbering` sur le dossier de démonstration : `ok`, `gaps = []`,
   `duplicates = []`, `malformed = []`.
2. Chaque série générée va de 1 à N sans interruption ; les pièces importées
   gardent leur numéro.
3. Une pièce supprimée du dossier produit bien un trou (le contrôle n'a pas été
   affaibli).
4. Cycle complet vert, `audit:aria` 0 anomalie.
