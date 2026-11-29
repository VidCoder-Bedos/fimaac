# P52 — Le suivi des écarts fiscaux : constat → justifié / corrigé

> Prompt exécuté tel quel (code + tests + mesures + journal). Lot suivant la
> P51 (vue cabinet), dans la continuité de la règle du dépôt : **un seul calcul
> par grandeur**, **aucune donnée d'entrée réécrite en silence**.

## 1. Le problème

La P50/P51 ont rendu les écarts fiscaux **visibles** : un mois déclaré deux
fois, une TVA déclarée fausse, un crédit ou un déficit non transmis, une
déclaration IS qui ne dit pas le même impôt que la liasse. Elles n'ont pas
rendu ces écarts **traitables**. Constat sur le dossier de démonstration :

| Écran | Ce qu'on voit aujourd'hui | Ce qui manque |
|---|---|---|
| Fiscalité → Contrôles fiscaux | « critique : attendu 2 473 332, constaté 90 000 » | dire *pourquoi* l'écart est fondé, ou *ce qui a été corrigé* |
| Vue cabinet (`Financials`) | le dossier reste critique à vie | distinguer un dossier **en écart** d'un dossier **traité** |
| Journal d'audit | rien | qui a statué, quand, sur quel contrôle, avec quel motif |

Le cabinet n'a que deux issues possibles devant un écart : le support (ticket,
courriel) ou le silence. Aucune des deux n'est vérifiable, et la seconde laisse
un faux positif à l'écran pendant des mois — c'est exactement le mécanisme qui
apprend aux utilisateurs à ignorer les alertes.

## 2. La décision

Un écart constaté ne s'efface **jamais** parce qu'on l'a commenté. On ajoute une
**décision** à côté du constat, jamais à sa place :

- `justifie` — l'écart est réel mais fondé (pièce, décision de l'administration,
  tolérance documentée). Il sort des critiques **à traiter**, reste affiché avec
  sa note, sa date et son auteur.
- `corrige` — la donnée a été corrigée. La décision ne vaut que si l'écart a
  **effectivement disparu** : le contrôle étant recalculé à chaque rendu depuis
  le grand livre, un « corrigé » dont l'écart persiste **redevient critique** et
  se signale comme `stale` (« Corrigé — écart persistant »).
- La **note est obligatoire** (5 caractères minimum), l'auteur et l'horodatage
  sont enregistrés, et chaque décision écrit une trace d'audit scellée
  (`FISCAL_CHECK_DECISION`, `FISCAL_CHECK_DECISION_RESET`).
- Une seule décision par couple (dossier, contrôle, exercice) : la dernière
  gagne. Une décision ne fuit pas d'un exercice à l'autre.

Rien dans les montants n'est modifié : `expected`, `actual` et `diff` restent
les sorties des moteurs (`computeTvaFiscal`, chaînage des déficits, liquidation
de la liasse). Une décision « corrigé » sur un écart de 2 383 332 FCFA affiche
toujours 2 383 332 FCFA.

## 3. Ce qui est livré

| Fichier | Contenu |
|---|---|
| `src/lib/types.ts` | `FiscalCheckDecision` (id, companyId, checkId, exercise, `status`, `note`, `authorId`, `updatedAt`) ; `DBState.fiscalCheckDecisions` |
| `src/lib/store.ts` | `DB_VERSION` **6 → 7**, clé `fiscalCheckDecisions` dans `COLLECTION_KEYS` (lecture des bases antérieures sans perte), constantes exportées pour les tests |
| `src/lib/fiscalCoherence.ts` | `FiscalCheckDecisionView` (+ `stale`), `applyDecisions`, `isCheckResolved`, `decisions` dans `FiscalCheckInput`/`DossierFiscalInput`, compteur `traites` dans `FiscalCoherenceSummary`, `points` de la vue cabinet filtrés |
| `src/lib/actions.ts` | `decideFiscalCheck`, `resetFiscalCheckDecision`, `fiscalCheckDecisionsFor` |
| `src/pages/Tax.tsx` | colonne « Décision » : Justifier / Corriger, note obligatoire, « Revoir » / « Retirer », bandeau « N écart(s) traité(s) », compteur `traites` |
| `src/pages/Financials.tsx` | colonne « Traités » dans la vue cabinet, décisions du dossier prises en compte |
| `src/lib/__tests__/fiscalCheckDecisions.test.ts` | **12 tests** |
| `docs/JOURNAL_CORRECTIONS.md`, `docs/RESTE_A_FAIRE.md` | traçabilité et registre |

## 4. La règle, en une phrase

> Une décision humaine se pose **à côté** du constat, jamais à sa place : elle
> ne peut pas changer un montant, seulement dire qu'un écart est assumé — et
> elle expire d'elle-même si la correction annoncée n'a pas eu lieu.

## 5. Mesures attendues (vérifiées par les tests)

| Mesure | Valeur |
|---|---|
| Note vide / 3 espaces | **refusée** (`ok: false`), 0 décision enregistrée |
| Note valide | 1 décision, auteur + horodatage ISO, trace `FISCAL_CHECK_DECISION` « Justifié — … » |
| Décision `justifie` sur `tva-somme` | montants **inchangés** (2 473 332 / 90 000 / −2 383 332), `traites` = **1**, `criticals` −1, `status` encore `critical` |
| Décision `corrige` sans correction | `stale: true`, `isCheckResolved` = false, `traites` = **0**, critiques **inchangés** |
| Décision `corrige` après régénération des 12 déclarations | `tva-somme` **conforme**, `stale: false`, `traites` = 1 |
| Deux décisions successives | **une seule** ligne, la dernière gagne |
| `resetFiscalCheckDecision` | `traites` 1 → **0**, trace `FISCAL_CHECK_DECISION_RESET` |
| Décision sur l'exercice courant | **aucune** décision visible sur l'exercice N-1 |
| Vue cabinet | point `tva-somme` **retiré** des points à traiter, `traites` = 1 ; « corrigé » non constaté → points et critiques **identiques** |

## 6. Vérifications exigées avant PR

`npx tsc --noEmit` 0 · `npx vitest run` **590/590 (54 fichiers)** · `npm run build` ·
`npm run check:conflicts` propre · dossier de démonstration inchangé
(actif = passif = 27 960 921, CA 20 190 000, IS dû 201 900, TVA annuelle
2 473 332, FEC 102 écritures / 80 951 571,00).

## 7. Hors périmètre (assumé)

- Pas de délégation de décision à un « valideur » distinct : la décision est
  prise par l'utilisateur connecté, l'audit dit lequel.
- Pas d'expiration automatique d'une justification (elle reste tant qu'elle est
  là ; la retirer est explicite).
- Les contrôles restent limités à TVA/IS et à l'exercice choisi.
