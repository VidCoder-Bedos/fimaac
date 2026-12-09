# P206 — Les documents suivent la langue du dossier

## Le défaut

`Documents.tsx` portait **119 accents hors commentaires**, en plus de libellés
français sans accent. L'arborescence, les vides, le téléversement, les statuts,
les diagnostics de lecture et les demandes de compléments ne suivaient pas la
langue choisie.

## Livré

- **107 clés `documents.*`** dans chacune des deux langues. Les identifiants de
  dossiers, de statuts et de natures restent des codes : changer de langue ne
  change ni les URL ni les données enregistrées.
- `videDocuments` prend la langue en dernier paramètre, avec le français par
  défaut ; les gestes et l'ordre des raisons restent inchangés.
- Mois et temps relatif présentés selon la langue du lecteur. Les autres appels
  à `relativeTime` conservent leur comportement français par défaut.
- `bilanConfiance` traduit les familles manquantes, noms de champs et phrases,
  sans changer les verdicts ou calculs. La demande générée traduit son objet,
  sa période et son corps, mais conserve sa catégorie, son échéance et ses
  nombres ; elle est montrée avant envoi.
- Les notes et avertissements OCR connus sont traduits à l’affichage, sans
  modifier les données stockées ; les valeurs et noms inclus sont conservés.
- `Documents.tsx` : **119 → 0** accents hors commentaires ; plafond global des
  écrans **2 217 → 2 098**. Les phrases sans accent, les clés et les paramètres
  sont également gardés par les tests, pas seulement par ce thermomètre.

## Restes explicitement nommés

Les notes et avertissements OCR inconnus ainsi que les détails libres d’erreur
peuvent rester en français ; ils sont conservés, avec un avertissement pour le
lecteur anglophone. Les messages connus sont traduits à l’affichage. La visionneuse `DocumentViewer`, les autres écrans et les
messages de bibliothèques non traitées restent des travaux distincts. Les
traces déjà enregistrées et les données historiques ne sont pas retraduites.

## Gardes et mutants

Quatre mutants rejoués sur la **suite complète** (2 093 tests), puis un
cinquième après ajout des tests OCR (2 096 tests), chacun restauré :

| Mutation | Tests rouges |
|---|---:|
| Libellé accessible du champ OCR figé en français | 1 |
| Langue retirée du bilan d'une carte | 1 |
| Corps de demande figé en français | 1 |
| Statut anglais recopié du français | 1 |
| Traduction des diagnostics OCR désactivée | 2 |

Le troisième mutant a d'abord survécu : les assertions vérifiaient les lignes
traduites mais pas la salutation ni l'introduction du corps. Elles ont été
renforcées et le mutant rejoué est désormais détecté.

## Vérification

`npm run verify` est vert : **2 096 tests sur 196 fichiers**, TypeScript et audits
réussis, build 2 777,69 kB (gzip 789,38 kB). Les tests
couvrent notamment les cinq verdicts de confiance, la parité des paramètres, la
stabilité des codes et les raisons de vide dans les deux langues.
