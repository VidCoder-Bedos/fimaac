# P198 — Un troisième écran, et les phrases qui venaient d'ailleurs

> P196 et P197 avaient traduit les libellés **écrits dans l'écran**. Missions &
> tâches a montré l'autre moitié du problème : ses phrases ne sont pas dans le
> fichier. Elles sortent de trois bibliothèques.

## Le défaut, mesuré

| Mesure | Avant | Après |
|---|---|---|
| caractères accentués hors commentaires dans `Missions.tsx` | **26** | **3** (des valeurs stockées) |
| clés `missions.*` | **0** | **43** |
| bibliothèques rendant des phrases françaises | **3** | **0** |
| codes machine affichés tels quels | **2** (`medium`, `révision`) | **0** |

Les trois bibliothèques :

| Module | Ce qu'il disait en français, quel que soit le lecteur |
|---|---|
| `videMissions.ts` | les deux vides (« Aucune mission », « Aucune tâche ») et `libelleDossier` |
| `rattachementTache.ts` | le résumé des tâches (« 3 tâches · 1 terminée · 2 à faire »), l'écart de progression, le retard |
| `statutTache.ts` | les trois états (« à faire », « en cours », « terminée ») |

Un écran traduit qui appelle une bibliothèque monolingue rend une phrase
française au milieu d'un écran anglais : traduire l'écran seul aurait produit un
mélange, pas une traduction.

## La règle

> **Une phrase se traduit là où elle est écrite, pas là où elle s'affiche.**

- les trois fonctions prennent `langue: Langue = "fr"` : **aucun appelant
  existant ne change**, et le français reste le défaut ;
- `Missions.tsx` lit `db.preferences.langue` une fois et la passe partout ;
- **le journal garde son mot** : `phraseStatutTache` (la trace d'audit) reste en
  français — une trace ne réécrit pas son passé (P195). D'où deux vocabulaires :
  la trace (`TASK_STATUS_LABELS`, désormais **non exporté**) et l'écran
  (`libelleStatutTache(statut, langue)`). L'export disparaît au lieu de gonfler
  la liste des exports que seuls les tests lisent ;
- les **codes machine** s'affichent avec une étiquette : `PRIORITE` et
  `TYPE_MISSION` sont des tables typées (`Record<string, Cle>`), et un code
  inconnu reste rendu tel quel — la règle de la P195.

## Un plafond qui baisse

La mesure « accents hors commentaires » est un thermomètre grossier, mais elle a
un mérite : elle se **plafonne**. Le test la mesure sur tous les écrans et
composants, avec `PLAFOND = 2619` (contre 2 642 avant ce lot) :

> Le plafond ne se met à jour **qu'à la baisse**. Une hausse demande un motif
> écrit dans le prompt du lot.

Un fichier traduit depuis un autre écran ne peut donc pas rendre du français
ailleurs sans faire échouer un test.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/i18n.ts` | 43 clés `missions.*` (FR/EN) |
| `src/pages/Missions.tsx` | écran, deux modales, priorités et types étiquetés |
| `src/lib/videMissions.ts` | vides et `libelleDossier` en deux langues |
| `src/lib/rattachementTache.ts` | résumé, écart, retard en deux langues |
| `src/lib/statutTache.ts` | `libelleStatutTache`, table française non exportée |
| `src/lib/__tests__/missionsBilingues.test.ts` | 15 tests, dont le plafond |
| 9 gardes de source des lots P117→P173 | mises à jour vers la forme localisée |

## Gardes (exécutées en échec avant d'être vertes)

| Geste | Résultat |
|---|---|
| remettre `title="Nouvelle mission"` en dur | **2 rouges** |
| laisser `missions.listeTaches` = « Tâches » en anglais | **1 rouge** |
| faire ignorer la langue par `phraseRetard` | **1 rouge** |
| ajouter une phrase française dans **un autre** écran | **1 rouge** (plafond : 2621 > 2619) |
| retirer `missions.creer` du catalogue | **ne compile pas** (`TS2345`) |
| restauré | **15/15** |

## Thermomètre (accents hors commentaires)

| Fichier | Reste |
|---|---|
| `Accounting.tsx` | 443 |
| `Liasse.tsx` | 375 |
| `Tax.tsx` | 349 |
| `Financials.tsx` | 206 |
| `Operations.tsx` | 128 |
| `Documents.tsx` | 119 |
| `Landing.tsx` | 115 |
| `Requests.tsx` | 112 |
| … 24 autres fichiers | 772 |
| **`Portal.tsx`**, **`Settings.tsx`**, **`Missions.tsx`** | **0** (Missions : 3, valeurs stockées) |

Total : **2 619** sur 32 fichiers (plafond posé).

## Reste

- 32 fichiers d'écrans (2 619 accents) : un écran par lot, plafond à la baisse ;
- les **libellés de données** (`StatusBadge`, `ROLE_LABELS`, statuts de documents,
  types de mission stockés) restent français — lot de données ;
- les **messages d'erreur d'`actions.ts`** (142 sites) : le prochain gros morceau,
  et le plus rentable, puisqu'ils s'affichent sur tous les écrans ;
- formats de date et de montant monolingues ; seules fr et en existent.
