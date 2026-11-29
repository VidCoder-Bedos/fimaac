# P79 — Une politique de tiers qui ne vaut que pour demain

> Prompt archivé avant exécution, 28/11/2026. Lot P79.

## Le constat

La P75 avait tranché : une ligne de compte 40x/41x sans auxiliaire est
**signalée** (ambre, `role="status"`) et **non refusée**, parce que refuser
bloquerait la correction des écritures anciennes. La décision était juste pour
la saisie ; elle laisse un dossier sans moyen de dire « chez moi, pas de
validation sans tiers ». Mesure sur la démonstration : **102** pièces validées
dont **62** portent une ligne de tiers muette — autrement dit, la moitié du
journal validé ne pourrait pas expliquer sa balance auxiliaire.

## La décision

**Le réglage est par dossier, explicite, et refusé s'il se retourne contre le
dossier.**

| Élément | Rôle |
|---|---|
| `Company.exigerTiersALaValidation?` | politique du dossier ; absent = permissif (comportement P75) |
| `setExigerTiers(companyId, valeur)` | active/désactive **en le traçant** (`POLITIQUE_TIERS`) ; l'activation est **refusée** si des pièces déjà validées deviendraient fautives, avec le nombre et trois numéros en exemple |
| `setEntryStatus(…, "validated")` | si la politique est active, refuse et **nomme les comptes** fautifs (via `missingThirdPartyLines`, P75/P14 — pas une seconde règle) |

À l'écran (onglet **Tiers**), une carte « Politique de tiers du dossier » porte
la case à cocher et explique les deux états. Le refus de validation remonte par
le toast existant de l'écran Écritures : le message arrive là où le geste a eu
lieu.

Ce qui n'a pas changé, volontairement : la saisie signale toujours sans
bloquer, et un dossier sans réglage se comporte exactement comme avant la P79.

## Le garde-fou

`src/lib/__tests__/politiqueTiers.test.ts` (6 tests) :

- sur la démonstration, activer la politique est **refusé** : « 62 pièce(s)
  déjà validée(s) … (VTE-0101…) », et le réglage ne bouge pas ;
- désactiver est toujours accepté et laisse `false` en base ;
- sans réglage, une pièce de tiers muette se valide (P75 intacte) ;
- avec réglage, la validation est refusée, « 4011 » est nommé, le statut reste
  `draft` ;
- la même pièce avec un fournisseur compatible se valide ;
- garde-fou de source : `actions.ts` appelle `missingThirdPartyLines` dans
  `setEntryStatus` et l'écran rend bien la carte de politique.

## Ce qui n'est pas fait

- Pas de politique **globale** (cabinet, organisation) : elle est par dossier ;
- pas de déblocage exceptionnel par pièce (pas d'« outrepasser » tracé) ;
- l'écran n'est vérifié que par lecture du source (pas de DOM de test) ;
- les 62 pièces validées de la démonstration restent à compléter : le refus
  d'activation le dit, et « Tiers manquants » reste le chemin de correction.
