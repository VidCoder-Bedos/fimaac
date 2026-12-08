# P199 — Les libellés de données parlent la langue du dossier

> P196–P198 avaient traduit les mots **écrits dans les écrans**. Restaient les
> mots que les écrans ne portent pas : ceux des **statuts** et des **rôles**.

## Le défaut, mesuré

| Mesure | Avant | Après |
|---|---|---|
| libellés de statut dans `ui.tsx` (français, une langue) | **25** | **0** |
| libellés de rôle dans `permissions.ts` | **13** | **13, en deux langues** |
| états de demande client dans `clientCatalog.ts` | **6** | **6, en deux langues** |
| accents hors commentaires dans `ui.tsx` | **16** | **0** |
| badges de statut vides pour un code inconnu | **oui** | **non** (le code s'affiche) |

`ui.tsx` portait **une seule table** : code → couleur → libellé français, lue par
`StatusBadge` dans six écrans. Traduire un écran ne pouvait donc rien y changer :
le badge disait « Validée » au milieu d'un écran anglais.

Et le portail lisait `STATUS_LABELS[req.status]?.label` : pour un état inconnu
(import, donnée ancienne), l'expression rendait `undefined` — **un badge vide**,
qui ne dit même pas le code.

## La règle

> **La couleur est une présentation ; le mot est une donnée.**

- `src/lib/libellesStatut.ts` : les **25 codes** avec leurs deux étiquettes, et
  `libelleStatut(status, langue = "fr")` ;
- `ui.tsx` ne garde que `STATUS_TONES`, la couleur — **deux tables, une seule
  liste de codes**, vérifiée par la garde : les deux listes doivent être égales ;
- `permissions.ts` : `libelleRole(role, langue = "fr")` ; `ROLE_LABELS` n'est plus
  exporté (le libellé se lit par la fonction, l'export ne grossit pas la liste
  des exports que seuls les tests lisent) ;
- `clientCatalog.ts` : `STATUS_TONES` (couleur) et `libelleStatutDemande(status,
  langue = "fr")` (mot) ;
- **un code inconnu s'affiche tel qu'il est enregistré**, dans les deux langues :
  un badge vide cachait le seul mot que la base savait dire ;
- les écrans déjà traduits passent leur langue (`StatusBadge … langue={langue}`,
  `libelleRole(user.role, langue)`) ; les autres gardent le français par défaut,
  sans changement de comportement.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/libellesStatut.ts` | 25 statuts × 2 langues, repli sur le code |
| `src/components/ui.tsx` | `STATUS_TONES` seulement, `StatusBadge({ status, langue })` |
| `src/lib/permissions.ts` | `libelleRole`, table française non exportée |
| `src/lib/clientCatalog.ts` | `STATUS_TONES`, `libelleStatutDemande` |
| `src/pages/Portal.tsx`, `Requests.tsx` | lisent la fonction, plus la table |
| `src/pages/Settings.tsx`, `AdminPages.tsx`, `Missions.tsx`, `components/AppLayout.tsx` | passent la langue du dossier |
| `src/lib/__tests__/libellesDonnees.test.ts` | 12 tests |

## Gardes (exécutées en échec avant d'être vertes)

| Geste | Résultat |
|---|---|
| `validated: "Validée"` en anglais | **2 rouges** |
| retirer un code de `STATUS_TONES` | **1 rouge** (les deux listes divergent) |
| faire rendre `""` à un code inconnu | **1 rouge** |
| retirer un rôle de la table anglaise | **ne compile pas** (`TS2741`) |
| restauré | **12/12** |

## Plafond

`PLAFOND` du thermomètre d'accents (P198) **baisse** de 2 619 à **2 603** : les
étiquettes de statut quittent `ui.tsx`. La règle ne change pas — le plafond ne se
met à jour qu'à la baisse.

## Reste

- 32 fichiers d'écrans (2 603 accents), dont les gros : `Accounting` 443,
  `Liasse` 375, `Tax` 349 ;
- les **types stockés** (`révision`, `clôture`), les priorités de tâche et les
  catégories de documents : mêmes tables, autres données — lot de données ;
- les **messages d'erreur d'`actions.ts`** (142 sites) : le prochain gros morceau ;
- formats de date et de montant monolingues ; seules fr et en existent.
