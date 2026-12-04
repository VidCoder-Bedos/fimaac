# P176 — Un délettrage dit pourquoi, et un lettrage refait porte sa dernière date

> Dernier reste de la P163 : « délettrage total seulement ; pas de relettrage ;
> pas de **motif** ». Ce lot referme le motif et **prouve** le relettrage.

## Le défaut, mesuré

Le délettrage est le seul geste du dossier qui **retire** un état comptable sans
dire pourquoi. Sa trace, telle que le journal l'écrit sur la démonstration :

```
UNLETTER | 1 ligne(s) délettrée(s) : A · lignes: e1:b4d4…
```

Rien sur le motif, rien sur ce qui a été retiré (ni le montant, ni le fait que
ces lignes étaient lettrées ensemble avant). Et deux gestes nuls passent pour des
succès :

| Appel | Retour | Trace | Effet |
|---|---|---|---|
| `unletterLines([ligne lettrée])` | `ok: true` | 1 `UNLETTER` | conforme |
| `unletterLines([ligne **non** lettrée])` | `ok: true` | **0** | rien — et rien ne le dit |
| `unletterLines([])` | `ok: true` | **0** | rien |

Enfin, le **relettrage** (lettrer, délettrer, relettrer) n'était couvert par
aucun test : la règle « la date suit la trace la plus récente » n'était écrite
que dans un commentaire.

## La règle

> **Un geste qui retire dit pourquoi — et un lettrage refait porte sa dernière
> date, pas la première.**

- `unletterLines(targets, motif)` : le **motif est obligatoire** (au moins trois
  caractères après nettoyage) ; vide, il refuse et ne touche à rien ;
- viser des lignes **non lettrées** est refusé nommément (« aucune de ces lignes
  n'est lettrée, il n'y a rien à délettrer »), sans trace ;
- la trace porte le motif et **ce qui existait avant** :
  `1 ligne(s) délettrée(s) : A — motif : erreur de code · lignes: e:l`, avec
  `before` = « 1 ligne(s) lettrées : A » ;
- le marqueur machine ` · lignes: ` reste **en dernier** : les identifiants ne
  sont pas noyés dans une phrase libre, `refsTrace` continue de les lire ;
- l'écran demande le motif dans une fenêtre dédiée, avec le code concerné ;
- après délettrage puis relettrage, la date de lettrage d'une ligne est celle de
  la **dernière** trace `LETTER` (prouvé par un test, pas par un commentaire) ;
- la démonstration délettre désormais **avec** son motif.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/lettrageTrace.ts` | `resumerDelettrage(code, refs, motif?)` insère le motif avant le marqueur |
| `src/lib/actions.ts` | `unletterLines(targets, motif)` : motif obligatoire, refus du geste nul, `before` renseigné |
| `src/pages/Accounting.tsx` | bouton « Délettrer » → fenêtre de motif (obligatoire) |
| `src/lib/seed.ts` | la démonstration délettre avec son motif |
| `src/lib/__tests__/delettrageMotif.test.ts` | 9 tests |

## Mesures attendues

| Cas | Attendu |
|---|---|
| motif vide ou `"  ok "` (< 3 caractères après nettoyage) | refus, **0** trace, ligne toujours lettrée |
| motif valide | ligne ouverte, **1** trace, motif présent, `before` renseigné |
| ligne non lettrée | refus nommé, **0** trace |
| lot mixte (1 lettrée + 1 non) | la lettrée est délettrée, l'autre intacte |
| `refsTrace` | retrouve toujours la ligne malgré le motif |
| `texteSansRefs` | montre le motif, jamais les identifiants |
| lettrer → délettrer → relettrer | 2 `LETTER` + 1 `UNLETTER`, code `B`, date = la **dernière** |
| dates fabriquées (J et J+3) | la date retenue est **J+3**, pas J |
