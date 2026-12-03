# P162 — Le journal d'audit parle la langue du dossier

> Reste de la promesse (2), « i18n des libellés », pris par le bout où il se voit :
> l'écran que l'on ouvre pour vérifier qui a fait quoi.

## Le défaut, mesuré

Le journal d'audit enregistre des codes machine — c'est son métier : un code ne
bouge pas quand l'interface change de langue. Mais l'écran les affichait **tels
quels**.

| Ce que l'écran montrait | Ce qu'un comptable y lit |
|---|---|
| `LETTER` sur `JournalEntryLine` | deux mots anglais et un nom de table |
| `VALIDATE_ENTRY` sur `JournalEntry` | idem |
| `letter`, `validate entry` (fil d'activité du tableau de bord) | le code, en minuscules |
| tableau nommé **« Country packs disponibles »** | le nom d'un autre écran, copié-collé |

Mesures sur le dossier de démonstration : **3** traces, **3** actions distinctes
(`LETTER`, `PLATFORM_SEED`, `VALIDATE_ENTRY`) et **3** entités (`JournalEntry`,
`JournalEntryLine`, `System`) — **aucune** ne s'affichait en français. Sur tout
le code, **70** codes d'action et **25** entités transitent par `audit(...)`.

La recherche du journal portait en plus sur `l.action` : taper « lettrage » ne
trouvait **rien**, alors que l'écran est censé afficher « Lettrage ».

## La règle

> **Le journal d'audit parle la langue du dossier — et ne cache rien.**

- `libelleActionAudit` / `libelleEntiteAudit` traduisent les codes connus ;
- un code **inconnu s'affiche tel quel** : une action ajoutée sans libellé se voit
  à l'écran, elle ne devient pas « Action inconnue » ;
- la recherche porte sur ce que l'écran **montre** (libellé, entité, détail) et
  accepte encore le code brut ;
- le fil d'activité du tableau de bord cesse de recopier le code en minuscules ;
- le tableau s'appelle enfin par son nom : **« Journal d'audit »**.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/auditLibelles.ts` (nouveau) | `libelleActionAudit` (70 libellés), `libelleEntiteAudit` (30 libellés), repli sur le code |
| `src/pages/AdminPages.tsx` | journal + fil d'activité traduits, recherche sur le libellé, `aria-label` corrigé |
| `src/lib/__tests__/auditLibelles.test.ts` (nouveau) | 7 tests, dont la couverture des codes réellement émis |

## Mesures

- couverture : **70/70** actions émises par `actions.ts` ont un libellé,
  **25/25** entités aussi — **0** repli sur le code, mesuré par script ;
- aucun libellé ne contient `_`, ne vaut le code en minuscules, ni ne commence ou
  ne finit par une espace ;
- démonstration : les **3** actions et les **3** entités de ses traces sortent en
  français (« Lettrage », « Initialisation de la plateforme », « Validation
  d'écriture » ; « Écriture », « Ligne d'écriture », « Système ») ;
- détail toujours nettoyé de ses identifiants (P138, `texteSansRefs`) : aucune
  trace de la démo ne contient `lignes:`.

## Gardes exécutées en échec

| Injection | Rouges |
|---|---|
| `LETTER` et `UNLETTER` retirés du dictionnaire **et** écran remis sur `{l.action}` **et** ancien `aria-label` rétabli | **4** |
| restauration | **7/7** |

## Vérifications

`tsc --noEmit` 0 erreur · `vitest` **1673/1673** (152 fichiers) · `npm run verify`
vert (conflits, `tsc`, trois audits, tests, build 13,61 s / 2 624,46 kB, gzip
745,31) · `audit:dead` **972 exports, 828 vivants, 105 de test seul, 0 inutile,
0 mort** · `audit:aria` **0** · `audit:tables` **0**.

## Reste

- la traduction est **statique** : pas de bascule de langue, pas de fichier de
  messages ; c'est un dictionnaire français, pas une internationalisation ;
- les codes d'action **non** émis par `actions.ts` (imports, paye, fiscalité)
  retombent sur le code brut, par choix assumé ;
- la recharge d'un code renommé côté produit ne se voit pas : un libellé orphelin
  reste dans le dictionnaire sans que rien ne le signale ;
- le journal reste paginé par 8/`slice` sur l'écran d'administration : les
  libellés sont traduits, pas la recherche plein texte au-delà du filtre.
