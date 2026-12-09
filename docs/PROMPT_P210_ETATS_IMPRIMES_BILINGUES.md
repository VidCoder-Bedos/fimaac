# P210 — Impression bilingue des états financiers

La feuille imprimée des états financiers suit la langue du dossier passée par
l'écran : 12 nouvelles clés bilingues et réutilisation des libellés de liasse,
montants localisés et trois tableaux aux noms accessibles traduits. La traduction
anglaise du nom de tableau « passif » précise qu'il inclut les capitaux propres.
Les contrôles connus sont traduits au rendu ; tout diagnostic inconnu est gardé.
Le français reste le défaut du composant. Aucun calcul, code ou donnée n'est
modifié ; les avertissements de déséquilibre et de validation professionnelle
sont conservés. La version anglaise précise que la traduction est indicative et
que les exigences de dépôt sont à vérifier.

`StatementsPrint.tsx` passe de 40 à 0 accents hors commentaires. Correction
P211 : ce fichier entre dans le thermomètre global, qui atteignait 1 808 après P210. Ce lot ne
traduit pas l'interface des états financiers ni les autres écrans.

Vérifications : `npm run verify` vert, 201 fichiers et 2 121 tests ; build
2 815,08 kB (gzip 799,66 kB). Deux mutants testés sur la suite complète :
contrôle non traduit et nom de tableau figé en français, 1 test rouge chacun ;
fichiers restaurés. Tests de rendu français et anglais, états équilibré et
non équilibré, montants et conservation des données.
