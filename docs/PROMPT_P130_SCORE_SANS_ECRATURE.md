# P130 — Un dossier sans écriture n'a pas de score

> P120 avait neutralisé l'**affichage** ; la **formule** était restée. Ce lot
> referme la promesse laissée ouverte en P120 : le score 60/30/10 rendait 100 sur
> un dossier vide, et ce 100 remontait dans la moyenne du portefeuille.

## Le défaut, mesuré

Sur un dossier sans écriture, les contrôles C1…C9 passent sur le vide (0 écart),
le plan normatif aussi (0 ko), et il n'y a aucune anomalie déclarée. Le calcul
`100×0,6 + 100×0,3 + 100×0,1` donnait donc **100** :

- la carte du dossier affichait, depuis P120, une phrase au lieu de l'anneau —
  mais le **nombre** continuait d'exister en mémoire ;
- `scoreMoyen` d'un portefeuille de deux dossiers (un noté 70, un vide) valait
  **85** : le dossier vide tirait la moyenne vers le haut.

## La règle

> **Le score d'un dossier sans écriture est « aucun »** — ni 100, ni 0, ni `null`
> déguisé en zéro. Il ne tire pas la moyenne, il ne s'affiche pas, et l'écran écrit
> « — » là où il n'y a rien à évaluer.

La pondération 60/30/10 reste **inchangée** pour un dossier qui a des écritures :
ce lot ne change pas la note, il dit seulement quand il n'y a pas de note.

## Livré

- `src/lib/scoreDossier.ts` (nouveau, pur) — `scoreConformite` (60/30/10, `null`
  sans écriture), `scoreMoyen` (moyenne des seuls dossiers évalués, `null` si
  aucun), `libelleScore` (« 87% » ou « — ») ; `scoreAnomalies` et `PartsScore`
  **internes**.
- `src/lib/liveCoherence.ts` — `score: number | null` ; les deux hooks
  (`useLiveCoherence`, `usePortfolioCoherence`) passent par la règle, plus aucune
  formule `* 0.6` recopiée.
- `src/lib/raisonConformite.ts` — `estConformeDossier` accepte un score `null` et
  répond `false`.
- `src/pages/ConformityWorkshop.tsx` — moyenne via `scoreMoyen`, tuile « Score
  moyen » en « — » s'il n'y a rien, carte d'un dossier non évalué sans anneau,
  badge de détail « Score — (aucune écriture) ».
- `src/lib/__tests__/scoreDossier.test.ts` — 12 tests ; `raisonConformite.test.ts`
  (phrase de P120 actualisée).

## Mesures

- `scoreConformite({ ecritures: 0, 100, 100, 0 }) → null` ; avec **une** écriture → `100`.
- Pondération intacte : `(100, 50, 0) → 85` ; dossier démo `(80, 100, 1) → 87`.
- Part des anomalies : 100 sans anomalie, `88`, `64`, plancher `0` (−12 chacune).
- `scoreMoyen([100, null, 50]) → 75` ; `[null, null]` et `[]` → `null`.
- `libelleScore(null) → "—"`, `(0) → "0%"`.
- Garde vérifiée **en échec** : garde `ecritures <= 0` retirée, les `null` comptés
  comme zéro dans la moyenne, libellé forcé en `%` → **4 tests** tombent ;
  restauré → 12/12.

## Cycle

`tsc` 0 · `vitest` **1337/1337** (125 fichiers, 12 nouveaux) · build 13,19 s /
2 580,46 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne**
(913 exports, 105 de test seul) · `audit:aria` **0** (239 contrôles, 294 boutons).

## Reste

- La moyenne du portefeuille n'est **pas** pondérée par la taille des dossiers :
  un dossier de 2 écritures compte autant qu'un de 200 (assumé, comme avant).
- Le badge « Conformes » continue de s'appuyer sur `entries` **et** sur le score
  (`null` → non conforme) : la double garde est volontaire.
