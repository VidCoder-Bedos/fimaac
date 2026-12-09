# P209 — Visionneuse de documents et pièces jointes bilingues

La visionneuse et la modale de pièces jointes suivent la langue du dossier :
26 clés bilingues pour les actions, états, avertissements et noms accessibles ;
catégories connues, champs OCR et diagnostics connus traduits à l'affichage.
Le temps relatif, le mois du formulaire et l'unité de taille suivent la langue.
Les noms, valeurs, codes, dates, fichiers et liaisons ne sont pas modifiés.
Le composant passe de 45 à 0 accents hors commentaires. Correction P211 : il
entre dans le thermomètre global, dont le total observé après P209 était 1 848.

Les diagnostics, champs ou catégories inconnus sont conservés tels quels et
peuvent rester en français ; aucun contenu libre n'est traduit. Les écrans de
comptabilité, fiscalité et autres ne sont pas couverts par ce lot.

`npm run verify` : 200 fichiers, 2 118 tests, build 2 812,78 kB (gzip 799,80 kB).
Deux mutants sur la suite complète : diagnostic OCR non traduit, 1 test rouge ;
nom accessible figé en français, 2 tests rouges. Les deux ont été restaurés.
