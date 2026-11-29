# P78 — Une règle qui ne vaut que pour demain laisse le dossier faux

> Prompt archivé avant exécution, 28/11/2026. Lot P78.

## Le constat

La P76 refuse les **nouvelles** incohérences de rattachement (client sur un
compte fournisseur, tiers sur un compte qui n'en est pas un, tiers inconnu) et
elle l'a écrit noir sur blanc : « les écritures **déjà** fausses ne sont pas
balayées ». Conséquence : un dossier importé, repris ou saisi avant la règle
peut contenir des rattachements faux que **personne** ne voit — la balance
auxiliaire les porte, le FEC les exporte, l'écran des tiers ne les montre pas
(il ne cherche que les lignes **sans** tiers). Mesure sur la démonstration :
**0** ligne incohérente, **62** lignes de tiers sans auxiliaire — la
démonstration est propre, donc rien ne prouvait que le contrôle existait.

## La décision

**On regarde le journal entier, et c'est la pièce qui parle.**

| Élément | Rôle |
|---|---|
| `motifIncoherenceLigne(compte, tiers, tiers)` | le motif d'**une** ligne, sans numéro — extrait de la règle P76, qui l'utilise désormais |
| `lignesIncoherentes(entries, tiers, companyId?)` | toutes les lignes **déjà enregistrées** fautives : pièce, date, ligne, compte, montant, tiers, nature attendue/réelle, motif |
| `corrigerTiersLigne(entryId, lineIndex, tierId)` | remplace le tiers **par un tiers conforme** — la correction applique la règle P76, elle ne peut pas créer une nouvelle faute |
| `detacherTiersLigne(entryId, lineIndex)` | retire un tiers qu'aucun tiers ne peut remplacer (compte non-tiers, tiers absent du dossier) ; la ligne de tiers retombe alors dans « Tiers manquants » |

`incoherencesTiers` (P76) n'a pas changé de comportement : elle préfixe
désormais le motif produit par `motifIncoherenceLigne` avec « Ligne *n* : ».
Une seule formulation pour l'écran de saisie, l'action et le balayage.

À l'écran (onglet **Tiers** de la Comptabilité), le bloc « Rattachements
incohérents » précède « Tiers manquants » : d'abord ce qui est faux, ensuite ce
qui manque. Chaque ligne offre les tiers **éligibles** au compte
(`tiersEligibles`, P75), un bouton *Corriger*, et un bouton *Détacher*. Le bloc
dit explicitement quand il n'y a rien à corriger — un silence ne prouve rien.

## Le garde-fou

`src/lib/__tests__/balayageTiers.test.ts` (10 tests) : journal propre → 0 ;
client sur un compte fournisseur déjà enregistré → 1 ligne, pièce et ligne
nommées, motif sans « Ligne 1 » ; tiers sur un compte `6` → « n'est pas un
compte de tiers » ; filtre de société ; motif unitaire identique à la P76 ;
correction refusée pour un tiers incompatible (ligne **inchangée**), acceptée
pour un tiers compatible (balayage vide ensuite) ; correction d'un compte
non-tiers refusée avec invitation à détacher ; détachement vérifié dans
« Tiers manquants » (+1) et refusé sur une ligne sans tiers ; enfin, garde-fou
de source : `actions.ts` ne recopie pas `tierCompatibleAvecCompte`.

Deux pièges rencontrés en écrivant les tests, et ce qu'ils ont appris :

- `mutate` est **mis en file** : mesurer `getDB()` juste après une mutation lit
  l'état d'avant. Les tests attendent la file (un tick) — sinon le balayage
  semblait ne rien trouver alors que la mutation était valide.
- `thirdPartyId` est `ID | null` : détacher s'écrit `= null`, pas `delete`
  (`TS2790`).

## Ce qui n'est pas fait

- Pas de correction **en masse** du balayage (une ligne à la fois, volontaire) ;
- pas de détection des tiers d'un **autre collectif** sur un compte correct
  (`4011` avec un fournisseur en `4012` reste toléré : c'est une affectation
  historique permise en P75/P76) ;
- pas de DOM de test : l'écran est vérifié par lecture du source.
