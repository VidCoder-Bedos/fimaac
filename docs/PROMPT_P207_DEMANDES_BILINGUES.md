# P207 — Les demandes suivent la langue du dossier

## Avant

`Requests.tsx` portait **112 accents hors commentaires**, ainsi que des textes
français sans accent. Cinq onglets partagent cet écran : demandes documentaires,
modèles, bibliothèque, paiements fiscaux et demandes clients.

## Livré

- **121 clés `demandes.*`** en français et en anglais : navigation, commandes,
  champs, confirmations, libellés accessibles et catégories du catalogue.
- `videDemandes` et `raisonListeVide` prennent la langue en dernier paramètre,
  avec le français par défaut. Le client ne reçoit pas de faux bouton pour une
  liste remplie depuis son portail ; un filtre vide reste distinct d'un
  catalogue épuisé.
- Les codes d'URL, de statut, de catégorie, de récurrence et de paiement ne sont
  pas traduits. Les statuts clients passent par `libelleStatutDemande`.
- `fcfa` et `relativeTime` acceptent la langue ; les autres appels conservent
  leur défaut français. Les montants du catalogue et des paiements suivent la
  langue du lecteur.
- `Requests.tsx` : **112 → 0** accents hors commentaires ; plafond global des
  écrans **2 098 → 1 986**. Les tests couvrent aussi des libellés sans accent,
  les paramètres du catalogue et les noms accessibles.

## Restes nommés

Les noms, descriptions et lignes de modèles stockés, les titres et messages
créés par les utilisateurs, ainsi que les erreurs renvoyées par les actions
peuvent rester en français : ce sont des données ou des messages provenant de
bibliothèques non converties. Les traces ne sont pas retraduites. Les autres
écrans, dont `LiassePrint`, `AdminPages`, `Accounting` et `Liasse`, ne sont pas
couverts par ce lot.

## Gardes et vérifications

Quatre mutants rejoués sur la **suite complète de 2 104 tests** puis restaurés :

| Mutation | Tests rouges |
|---|---:|
| Nom accessible du filtre recopié en français | 5 |
| Langue retirée du statut client | 1 |
| Raison anglaise d'un double filtre recopiée en français | 1 |
| Langue retirée du montant | 1 |

`npm run verify` vert : TypeScript, audits, **2 104 tests sur 197 fichiers** et
build 2 793,73 kB (gzip 792,83 kB). Les tests couvrent les vides, les codes, les
places, les libellés accessibles et les montants dans les deux langues.
