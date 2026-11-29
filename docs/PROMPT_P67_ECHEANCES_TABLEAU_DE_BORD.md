# P67 — Le tableau de bord ne comptait pas les bonnes échéances

> Prompt archivé avant exécution, 28/11/2026. Lot P67.

## Le constat

Le produit a **deux calendriers d'échéances**, et ils ne disent pas la même
chose :

| Où | Source | Contenu |
|---|---|---|
| Centre des obligations | `generateObligationInstances` (catalogue Togo, reports jours ouvrés, périodicité TVA du dossier) | 100+ échéances réelles, calculées |
| Tableau de bord, fiche société | `db.taxDeadlines` (collection persistée) | **3 lignes** posées par le seed, jamais régénérées |

Conséquence directe : le tableau de bord affiche « En retard : 0 » alors que le
Centre des obligations en montre douze, et la liste « Échéances » du tableau de
bord parle de trois obligations de démonstration pendant que le dossier en a
quarante. Ce n'est pas un détail d'affichage : c'est le compteur qu'un cabinet
regarde en premier. « La même grandeur ne se calcule qu'une fois » (P53) — ici
elle était calculée **deux fois**, dont une fois à la main dans le seed.

## La décision

1. **Un module, un calendrier.** `calendrierReglementaire({sociétés, salariés,
   jours fériés, aujourd'hui, horizon})` rend les instances réglementaires du
   périmètre, la synthèse (`summarizeObligations`, déjà écrit et testé), le
   nombre **en retard**, le nombre **urgent (≤ 7 jours, hors retard)** et les
   **prochaines** échéances non soldées, triées.
2. **Le tableau de bord lit ce module**, plus `taxDeadlines` : les deux
   compteurs (en retard, urgents) et la liste « Échéances » viennent du même
   calcul que le Centre des obligations.
3. **La fiche société aussi** : les trois prochaines obligations réglementaires
   remplacent les lignes de démonstration.
4. **`taxDeadlines` reste** ce qu'elle est : un **suivi manuel** (statut, agent
   assigné) qui ne prétend pas être le calendrier. Aucune suppression de
   données, aucun écrasement : on cesse de s'en servir comme d'une vérité.

La fenêtre par défaut part du **1er du mois courant** (les échéances passées du
mois restent visibles et « en retard »), sur **3 mois**.

## Le livré

- `src/lib/calendrierReglementaire.ts` : `fenetreDuCalendrier`,
  `calendrierReglementaire`, `SOLDEE` (statuts considérés comme traités).
- `src/pages/Dashboard.tsx` : les deux compteurs + la liste « Échéances ».
- `src/pages/Companies.tsx` : « Échéances » de la fiche société.
- `src/lib/__tests__/calendrierReglementaire.test.ts` (~9 tests).
- Doc, journal, `RESTE_A_FAIRE.md`.

## Les mesures

- fenêtre : 2026-06-15 + horizon 3 → du **2026-06-01** au **2026-08-31**
  (trois mois couverts, mois courant compris) ; cas extrême 2026-12-31 + 1 →
  2026-12-01 → 2026-12-31 ; date illisible → repli sur aujourd'hui.
- démo, juin 2026 : la **TVA de mai** est due le **2026-06-15**, dans le
  calendrier comme au Centre des obligations.
- `enRetard` **=** `summary.overdue` **=** nombre d'instances `en_retard`
  (novembre 2026 : **> 0**) — alors que les trois lignes `taxDeadlines` du seed
  donnent **0**.
- 2026-07-10 : `urgents` **> 0** (TVA du 15 juillet), et exactement le nombre
  d'échéances entre le 10 et le 17.
- `prochaines` triées par date, soldées (`paye`, `depose`) exclues.
- périodicité : **12** `TVA_MENSUELLE` en mensuel, **4** en trimestriel (les
  deux obligations TVA du catalogue — déclaration et état des tiers — suivent).
- jours fériés : TVA de juillet due le **2026-08-17** (15 août = samedi), puis
  **2026-08-18** quand le 17 est déclaré férié.
- sans société : calendrier **vide**, aucun compteur, aucune erreur.

## Les vérifications

- `npx tsc --noEmit` : **0 erreur**.
- `npx vitest run` : **721/721** (69 fichiers, 10 nouveaux ; les 711 antérieurs
  passent sans retouche).
- `npx vite build` : **12,69 s**.
- `npm run check:conflicts` : propre.
- Dossier de démonstration inchangé : TVA 2 473 332, IS dû 201 900, crédit
  318 100, actif = passif 27 960 921.

## Critères d'acceptation

- fenêtre : aujourd'hui 2026-06-15, horizon 3 → du **2026-06-01** au
  **2026-08-31** (trois mois, mois courant compris) ;
- démo, juin 2026 : la TVA de mai est due le **2026-06-15** dans le calendrier ;
- `enRetard` = nombre d'instances `en_retard` de `summarizeObligations` (même
  calcul, pas une seconde règle) ;
- aujourd'hui 2026-07-10 : au moins une échéance **urgente** (TVA du 15 juillet,
  à 5 jours) ;
- `prochaines` triées par date croissante, soldées exclues ;
- TVA trimestrielle : **4** échéances `TVA_MENSUELLE` sur l'année, **12** en
  mensuel ;
- tableau de bord : `enRetard` **> 0** sur la démo en novembre 2026, là où les
  trois lignes du seed donnaient **0** ;
- dossier de démonstration inchangé (TVA 2 473 332, IS dû 201 900, actif =
  passif 27 960 921).

## Ce qui reste ouvert

- **`taxDeadlines` existe toujours** : c'est un suivi manuel (statut, agent
  assigné) qui ne s'affiche plus comme un calendrier. La supprimer demanderait
  de reprendre ses statuts dans les instances réglementaires — un lot à part.
- Le calendrier se calcule **à chaque affichage** (aucune persistance, donc
  aucun état à réconcilier) : c'est ce qui garantit l'unicité, au prix d'un
  recalcul pour chaque société du portefeuille.
- Les **statuts de dépôt/paiement** des instances ne sont pas encore saisissables
  depuis l'accueil ; le Centre des obligations reste l'écran de travail.
