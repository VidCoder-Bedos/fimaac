# P183 — L'historique d'un code de lettrage se lit là où on le délettre

> Reste nommé par la P176 : « l'historique d'un code à l'écran ».

## Le défaut, mesuré

L'écran de lettrage (`Accounting.tsx` → `LettrageView`) affichait, pour chaque
code : un badge, le nombre de lignes, les soldes D/C, un badge « partiel », et un
bouton « Délettrer ». **Rien sur son passé.**

Trois conséquences mesurables :

1. un code **repris** après délettrage (P163) se présentait comme un lettrage
   neuf : impossible de savoir qu'il avait déjà servi deux fois ;
2. le **motif** exigé par la P176 (« il doit dire son motif ») ne se relisait que
   dans le journal d'audit, en texte brut mêlé aux identifiants de lignes ;
3. les traces antérieures à la P138 (sans désignation machine) étaient
   indatables à l'écran, alors que leur tête annonce déjà « 2 ligne(s) ».

## La règle

> **Un code qui a servi se raconte là où on le manipule : quand, quoi, combien —
> et pourquoi quand il a été retiré.**

- `historiqueParCode(logs)` : les traces `LETTER` et `UNLETTER`, par code, **du
  plus récent au plus ancien** ;
- chaque événement porte son jour, son geste, son nombre de lignes et, pour un
  délettrage, son **motif** relu hors de la partie machine (`motifTrace`) ;
- le nombre de lignes se lit dans la désignation (P138) et, à défaut, dans la
  tête de la trace (`nombreLignesTrace`) — jamais zéro par défaut ;
- un code repris porte un badge **« code repris »** et une phrase qui dit combien
  de fois il a servi ;
- une trace non datable reste dans l'historique avec la mention « date inconnue » :
  on n'invente pas un jour.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/historiqueLettrage.ts` | `historiqueParCode`, `reprisesDuCode`, `phraseCodeRepris`, `phraseEvenement` |
| `src/lib/lettrageTrace.ts` | `motifTrace`, `nombreLignesTrace` |
| `src/pages/Accounting.tsx` | bouton « Historique » par code, panneau daté, badge « code repris » |
| `src/lib/__tests__/historiqueLettrage.test.ts` | 9 tests |

## Mesures attendues

| Cas | Attendu |
|---|---|
| lettrage du 12/03 puis délettrage motivé du 02/04 | deux lignes, la plus récente en tête, motif « code erroné » |
| trace d'avant la P138 | `3 ligne(s) lettrées : B` → 3 lignes |
| deux codes, une autre action | chacun son historique, l'action étrangère ignorée |
| code servi deux fois | « Ce code a déjà servi 2 fois… » + badge |
| motif | extrait sans la partie machine, `null` sur un lettrage |
| trace non datable | présente, « date inconnue » |
| écran | « Historique », « code repris », « Aucune trace pour ce code » |
