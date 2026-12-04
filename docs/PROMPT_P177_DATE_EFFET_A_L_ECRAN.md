# P177 — Une règle datée se voit et s'édite là où on la lit

> Reste laissé par la P172 : « pas d'**édition** de la date d'effet depuis l'écran
> du moteur réglementaire » et « le registre de démonstration ne porte **aucune**
> date ». Ce lot referme les deux.

## Le défaut, mesuré

La P172 a appris au **moteur** à ne faire valoir une règle qu'à partir de sa
`effectiveFrom`. Rien, en revanche, ne permettait de la **poser** : la donnée
existait, l'écran l'ignorait.

| Écran | Ce qu'il montre d'une règle | Ce qu'il permet |
|---|---|---|
| `Tax.tsx` → `RuleRow` | code, nom, source, version, taux, badge | modifier le **taux** et « vérifié » — **pas la date** |
| `AdminPages.tsx` → `AdminRegulatory` | code, nom, source, version, taux, base | **rien** (lecture seule) — la date n'apparaît nulle part |

Et le registre de démonstration, lui, ne portait **aucune** date :

```
rule-tva 18 %  · rule-is 27 %  · rule-tss 0 %   → effectiveFrom : absent sur les trois
```

Conséquence : la résolution par date de la P172 était correcte mais **invisible**
— aucune règle datée sur l'écran, aucune démonstration d'une bascule.

## La règle

> **Une date d'effet se pose là où la règle se lit — et une date qui n'existe pas
> ne s'écrit pas.**

- `estDateEffetValide("AAAA-MM-JJ")` : format strict **et** date réelle —
  `2026-02-30`, `2026-13-01`, `01/07/2026` et `""` sont refusés ;
- `daterRegleFiscale(id, date | null)` : règle inconnue → refus nommé ; date
  invalide → refus qui dit **pourquoi** ; date identique → rien à écrire, donc
  rien de tracé ; sinon la date est écrite et **tracée** (`TAX_RULE_DATE`) avec
  l'avant et l'après, `null` s'écrivant « aucune (toute période) » ;
- l'écran `RuleRow` porte un champ « En vigueur depuis », affiche l'état courant
  (« en vigueur depuis le 01/01/2026 » ou « aucune date — vaut sur toute
  période ») et prévient que **les déclarations déjà générées ne sont pas
  recalculées** : elles sont figées, la date ne vaut que pour les suivantes ;
- `AdminRegulatory` affiche la date en lecture, à côté de la version ;
- le registre de démonstration est **daté** (`effectiveFrom` au 1er janvier de
  l'exercice pour les trois règles) — sans changer un seul montant, ce que la
  suite de tests vérifie.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/dateEffet.ts` | `estDateEffetValide`, `libelleDateEffet` |
| `src/lib/actions.ts` | `daterRegleFiscale(id, date)` : refus nommés, trace `TAX_RULE_DATE` |
| `src/lib/auditLibelles.ts` | `TAX_RULE_DATE` en français |
| `src/pages/Tax.tsx` | champ « En vigueur depuis » + enregistrement + avertissement |
| `src/pages/AdminPages.tsx` | la date d'effet affichée dans le moteur réglementaire |
| `src/lib/seed.ts` | les trois règles portent leur date d'effet |
| `src/lib/__tests__/dateEffetEcran.test.ts` | 10 tests |

## Mesures attendues

| Cas | Attendu |
|---|---|
| `2026-07-01` | valide |
| `2026-02-30`, `2026-13-01`, `01/07/2026`, `""`, `null` | refusés |
| règle inconnue | refus, **0** trace |
| date invalide | refus, date inchangée, **0** trace |
| date posée | `effectiveFrom` écrit, **1** trace « … → 2026-07-01 » |
| date retirée (`null`) | `effectiveFrom` effacé, trace « 2026-07-01 → aucune (toute période) » |
| même date | `ok: true`, **0** trace |
| règle datée au 01/07 | au 30/06 plus aucune règle en vigueur (mention indicative de la P172), au 01/07 elle reprend |
| démonstration datée | les trois règles portent une date, les montants des déclarations ne bougent pas |
