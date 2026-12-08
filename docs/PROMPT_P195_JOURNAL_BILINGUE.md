# P195 — Le journal se lit dans la langue choisie, la base garde ses codes

> Suite directe de la P194 : la navigation parle deux langues, le journal
> d'audit — l'écran le plus lu par un comptable — restait français.

## Le défaut, mesuré

`auditLibelles.ts` traduisait les codes machine du journal (`ADJUST_STOCK`,
`JournalEntryLine`) en français, une fois pour toutes :

| Mesure | Valeur |
|---|---|
| actions traduites | **106** |
| entités traduites | **41** |
| langues | **1** |
| conséquence pour un lecteur anglophone | il lit « Ajustement de stock », « Ligne d'écriture » |

## La règle

> **Le journal se lit dans la langue choisie ; la base garde ses codes machine.**

- deux tables anglaises, déclarées `Record<CodeAction, string>` et
  `Record<CodeEntite, string>` : une action ajoutée sans traduction **ne compile
  pas** ;
- `libelleActionAudit(action, langue = "fr")` et `libelleEntiteAudit(entity,
  langue = "fr")` : le français reste le défaut et le texte de référence ;
- un **code inconnu s'affiche tel qu'il est enregistré**, dans les deux langues :
  une trace qui dirait « action inconnue » cacherait le seul mot que la base sait
  dire ;
- l'écran du journal passe la langue du dossier (`preferences.langue`, P194), et
  la **recherche** porte sur les deux langues *et* sur le code : taper
  « lettrage » comme « lettering » trouve la même ligne.

## Garde de traduction

Une égalité français/anglais ne prouve rien (« Mission », « Note », « System »
sont les mêmes mots). Ce qui trahit une copie, c'est **le français dans
l'anglais** : accents, élisions, articles. La garde refuse donc, dans chaque
libellé anglais, `[éèêëàâçùûôîïœ]` et `d'`, `l'`, `une`, `des`, `du`, `au(x)`,
`d'un`, `d'une`. Et elle vérifie que les deux tables portent **exactement** les
mêmes codes, en lisant le fichier source (aucun export de plus).

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/auditLibelles.ts` | `ACTIONS_EN`, `ENTITES_EN`, signatures `(…, langue = "fr")` |
| `src/pages/AdminPages.tsx` | journal et fil d'activité dans la langue du dossier, recherche bilingue |
| `src/lib/__tests__/libelleAuditBilingue.test.ts` | 7 tests |
| `src/lib/__tests__/auditLibelles.test.ts` | la garde de source de la P162 suit la nouvelle signature |

## Mesures attendues

| Cas | Attendu |
|---|---|
| `ADJUST_STOCK` fr / en | « Ajustement de stock » / « Stock adjustment » |
| `JournalEntryLine` fr / en | « Ligne d'écriture » / « Entry line » |
| `TAX_RULE_FORGET` en | « Withdrawn version forgotten (trash) » |
| code inconnu | rendu tel quel, dans les deux langues |
| langue inconnue | français |
| parité | 106 actions et 41 entités, mêmes codes de part et d'autre |
| copie du français | refusée (accents, élisions, articles) |

## Gardes

- un libellé anglais laissé en français (`ADJUST_STOCK`) → **1 rouge** ;
- `libelleActionAudit` qui ignore la langue → **2 rouges** ;
- restauré → 7/7.

## Reste

- les **≈ 1 300 chaînes des écrans** restent françaises (reste P194) ;
- les **messages d'erreur** d'`actions.ts` et les **textes `after`** du journal
  (écrits en français au moment du geste) ne sont pas traduits — un journal
  bilingue ne peut pas réécrire son passé ;
- les formats de date et de montant restent monolingues ;
- seules fr et en existent.
