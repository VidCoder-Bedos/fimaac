# P208 — La présentation de la liasse imprimée suit la langue du dossier

## Avant

`LiassePrint.tsx` portait **93 accents hors commentaires** et des libellés sans
accent. Les tableaux, la présentation des montants et les avertissements ne
suivaient pas la langue du dossier.

## Livré

- **90 clés `liassePrint.*`** en français et en anglais pour la page de garde,
  les postes, en-têtes et noms accessibles, les diagnostics et mentions.
- `PrintLine` prend la langue en paramètre facultatif : les valeurs, la règle
  qui masque les zéros non gras et le français par défaut sont inchangés.
- Les **69 textes connus** des moteurs TAFIRE, notes annexes et contrôles sont
  traduits à l'affichage ; les données de calcul et traces restent inchangées.
  Les valeurs et codes des comptes non rattachés sont conservés.
- Le document avertit qu'il s'agit d'un document de travail à faire viser par
  un professionnel ; la version anglaise précise que la traduction est fournie
  à titre indicatif et que les exigences officielles de dépôt sont à vérifier.
- Fichier **93 → 0** accents hors commentaires ; plafond des écrans **1 986 →
  1 893**. Tests de parité, de noms accessibles et de rendu des montants.

## Restes nommés

Un libellé dynamique inconnu ou fourni par un tiers est conservé tel quel et
peut donc rester en français. Les données propres à l'entreprise, les libellés
et traces enregistrés ne sont pas retraduits. La traduction n'est pas une
validation réglementaire. Les autres écrans de la plateforme restent distincts.

## Gardes et vérifications

Trois mutants sur la suite complète de **2 109 tests** : nom accessible figé
(1 rouge), avertissement anglais recopié (2 rouges), langue retirée des lignes
imprimées (1 rouge). Après l'ajout des traductions des moteurs, deux mutants sur
la suite complète de **2 115 tests** : libellé TAFIRE retiré (1 rouge), détail
d'un contrôle non traduit (1 rouge). Tous ont été restaurés.

`npm run verify` est vert : TypeScript, audits, **2 115 tests sur 199 fichiers**
et build 2 809,77 kB (gzip 798,45 kB).
