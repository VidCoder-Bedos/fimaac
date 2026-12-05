# P191 — Un code partiel dit ce qui reste ouvert

> Reste nommé par la P186 : « le code reste partiel, mais le groupe ne le dit
> qu'avec un seul nombre, et le montant à retirer n'est pas proposé ».

## Le défaut, mesuré

La P150 a appris à lettrer un montant (60 000 sur 100 000), la P186 à en retirer
un. L'écran résumait un code partiel ainsi :

```tsx
{… && <Badge tone="amber">partiel {fcfa(sommeDesMontantsLettres)}</Badge>}
```

Trois défauts dans un seul badge :

1. il affiche le montant **lettré** sous le mot « partiel » — on peut le lire
   « il reste 40 000 à lettrer » alors qu'il dit « 60 000 sont lettrés » ;
2. il ne dit pas le **total** des lignes du code : 60 000 sur quoi ?
3. il ne dit pas le **reste ouvert**, qui est précisément ce que l'écran sert à
   voir.

Et la fenêtre « Retirer un montant » s'ouvrait **vide**, sans dire la borne : il
fallait se souvenir de ce que la ligne portait, sous peine de refus
(« on ne retire pas plus qu'il n'y a »).

## La règle

> **Un badge de lettrage dit trois nombres — lettré, total, reste — et propose ce
> que la ligne porte.**

- `resteDuCode(lignes)` rend `{ lettre, total, reste, partiel, lignes }` ; `reste`
  ne peut pas être négatif, les montants sont arrondis, et un code qui ne lettre
  rien **n'est pas** partiel ;
- `phraseResteDuCode` : « partiel : 60000 FCFA lettrés sur 100000 · 40000 encore
  ouverts » — ou `null` quand tout est lettré ;
- le bouton « Retirer un montant » ouvre la fenêtre avec **le montant que la
  ligne porte** déjà saisi, et la borne dite en clair (`au plus 60 000 FCFA,
  c'est ce que cette ligne porte`).

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/lettrageReste.ts` | `resteDuCode`, `phraseResteDuCode` |
| `src/pages/Accounting.tsx` | badge à trois nombres, montant proposé, borne affichée |
| `src/lib/__tests__/lettrageReste.test.ts` | 11 tests |

## Mesures attendues

| Cas | Attendu |
|---|---|
| code entièrement lettré | `partiel: false`, phrase `null` |
| 60 000 sur 100 000 | lettré 60 000 · total 100 000 · reste 40 000, phrase exacte |
| 3 lignes dont deux partielles | lettré 105 000 · total 150 000 · reste 45 000 |
| ligne lettrée sans `letteredAmount` | compte pour son total |
| montant déclaré = total | ligne entière, pas une part |
| code sans lettrage | `partiel: false` (il ne porte rien) |
| montants non entiers | lettré et reste entiers, `lettre + reste = total` |
| code vide | `{ 0, 0, 0, false, 0 }` |

## Gardes

- `partiel` réduit à `reste > 0` → **1 rouge** ;
- chaque ligne comptée comme lettrée en entier (`lettre += montant`) → **3 rouges** ;
- restauré → 11/11.
