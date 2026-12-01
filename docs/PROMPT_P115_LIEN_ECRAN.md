# P115 — Un lien s'écrit une fois, et se relit

## Le défaut, mesuré

La P113 a donné une adresse à la balance (`?classe=`), la P114 au grand livre
(`?compte=`). Il manquait le geste qui va de l'un à l'autre : « voir le grand
livre de ce compte ».

Écrit naïvement, ce geste demande **deux** écritures d'URL — changer l'onglet,
puis poser le compte — et chacune repart de la même chaîne périmée : la seconde
écrase la première. Résultat mesuré :

```
écriture 1 : ?onglet=ledger   (depuis recherche "")
écriture 2 : ?compte=401      (toujours depuis recherche "")
→ l'utilisateur arrive sur le grand livre… sans compte.
```

Et ce défaut n'est pas visible dans un test de rendu (le projet n'a pas jsdom) :
il se mesure sur la **composition** de l'URL.

## Les décisions

1. **Une seule fonction pure compose le lien** (`lienEcran`) : elle enchaîne
   `ecrireOnglet` (P77) puis `ecrireValeur` (P104) sur la chaîne produite, jamais
   sur la chaîne d'origine.
2. **Le lien doit se relire.** Un lien qui ne se relit pas est un lien qui ne
   fait rien : chaque test passe la chaîne produite aux **lecteurs réels**
   (`lireOnglet`, `lireValeur`) et vérifie qu'ils retrouvent les deux valeurs.
   Sur la démo, **tous** les comptes mouvementés sont vérifiés, pas un exemple.
3. **Une seule écriture d'URL par geste**, via `useLienEcran` (un seul
   `setParams`, gardé par test) : deux `setParams` dans le même geste = le second
   écrase le premier. Le paramètre inconnu n'est jamais écrit (pas de
   `?compte=999` menteur), et l'onglet par défaut non plus (une URL propre reste
   propre).
4. **Le geste est nommé à l'écran** : chaque ligne de la balance porte un bouton
   dont le nom accessible est « Grand livre du compte 401 » ; le clic n'ouvre pas
   la fiche de compte (le double-clic garde ce rôle), il **navigue**.
5. **Le geste pousse une entrée d'historique** : c'est une navigation, le Retour
   doit revenir à la balance — contrairement à un changement d'onglet, qui la
   remplace (P82).

## Le périmètre

| Fichier | Geste |
|---|---|
| `src/lib/lienEcran.ts` | **nouveau**, pur : `lienEcran` |
| `src/lib/useOngletUrl.ts` | `useLienEcran` : un seul `setParams`, en `push` |
| `src/pages/Accounting.tsx` | bouton « grand livre » par ligne de balance, `ouvrirGrandLivre("ledger", code)` |
| `src/lib/__tests__/lienEcran.test.ts` | **nouveau**, 9 tests |

## Les critères d'acceptation

- [x] `lienEcran("ledger", …, "401")` → `?onglet=ledger&compte=401`, **et** les
      deux lecteurs de P77/P104 le relisent.
- [x] Les autres paramètres (`classe`, `exercice`) survivent à la composition.
- [x] Un compte inconnu n'est pas écrit : `?onglet=ledger` seul.
- [x] Le défaut d'onglet n'est pas écrit : `?compte=401` seul.
- [x] Les **32** comptes mouvementés de la démo produisent chacun un lien qui se
      relit (onglet et compte).
- [x] La page câble le geste en une écriture : `useLienEcran(` et
      `ouvrirGrandLivre("ledger", code)`.
- [x] Le bouton de ligne est nommé : `aria-label={`Grand livre du compte ${r.code}`}`,
      avec `stopPropagation` pour ne pas déclencher le double-clic.
- [x] `useLienEcran` n'écrit l'URL **qu'une fois** (garde : un seul `setParams(`
      dans son corps).
- [x] Garde vérifiée **en échec** : deux `setParams` rétablis + bouton débranché →
      2 tests tombent ; restauré → 9/9.
- [x] Contraste : la classe `text-slate-400` du bouton (2.56:1) a été refusée par
      `contrast.test.ts` → `text-slate-500` / `hover:text-indigo-700`.
- [x] Cycle complet vert : `tsc` 0, `vitest` **1144/1144** (112 fichiers), build
      12,90 s / 2 558,84 kB, `check:conflicts` propre, `audit:dead` **0 mort,
      0 interne** (878 exports, 105 de test seul), `audit:aria` **0**.

## Ce que ce lot ne fait pas

- Pas de lien inverse (grand livre → balance filtrée sur la classe du compte) :
  le compte suffit, la classe se déduit du code et n'apporte rien de plus.
- Pas de lien depuis la fiche de compte (`AccountInquiry`) : elle est une modale
  posée sur la balance, et son bouton de fermeture ramène déjà à l'écran.
- Les écrans vides encore muets (item 14 du registre) restent à faire.
