# P186 — Un délettrage peut retirer un montant, pas tout le code

> Dernier reste du lettrage, nommé depuis la P150 : « reste le **délettrage
> partiel** ».

## Le défaut, mesuré

La P150 a appris à **lettrer** un montant partiel : une facture de 100 000
réglée par 60 000 se lettre de 60 000, et le reste demeure ouvert. Le geste
inverse n'existait pas :

```
unletterLines(targets, motif)   →  retire le code de **toutes** ses lignes, en entier
```

Ramener un règlement de 60 000 à 40 000 obligeait donc à délettrer **tout** le
code puis à relettrer — deux gestes, deux traces, et la nuance perdue.

## La règle

> **Ce que le lettrage a su faire à l'endroit, le délettrage le fait à l'envers :
> retirer un montant, et dire ce qui reste.**

- `verdictDelettragePartiel(ligne, montant)` : ligne non lettrée → refus ·
  montant nul, négatif ou non fini → refus · montant **plus grand que ce qui est
  lettré** → refus (« 70 FCFA demandés, 60 FCFA lettrés — on ne retire pas plus
  qu'il n'y a ») · sinon `restant` et `retireTout` ;
- `unletterMontant(entryId, lineId, montant, motif)` : motif obligatoire
  (≥ 3 caractères), période clôturée refusée, ligne introuvable refusée ; un
  retrait total **efface le code**, un retrait partiel abaisse `letteredAmount` ;
- la trace garde la forme de la P138/P176 — texte lisible, ` — motif : … `,
  puis ` · lignes: e:l` — donc `motifTrace`, `refsTrace` et l'historique de la
  P183 continuent de la lire ;
- l'écran liste désormais **les lignes de chaque code** avec leur montant lettré
  et un bouton « Retirer un montant » (montant + motif).

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/delettragePartiel.ts` | `verdictDelettragePartiel`, `phraseDelettragePartiel` |
| `src/lib/actions.ts` | `unletterMontant` |
| `src/pages/Accounting.tsx` | lignes du code, bouton et modale « Retirer un montant » |
| `src/lib/__tests__/delettragePartiel.test.ts` | 8 tests |

## Mesures attendues

| Cas | Attendu |
|---|---|
| 60 000 lettrés, retrait de 20 000 | 40 000 restent lettrés, la ligne reste partielle |
| retrait égal au montant lettré | code effacé, ligne ouverte en entier |
| retrait supérieur | refus nommé, **0** trace |
| motif `"ab"` | refus, **0** trace |
| trace | « lettrage C : 20000 FCFA retirés, 40000 FCFA restent lettrés — motif : … · lignes: e:l » |
