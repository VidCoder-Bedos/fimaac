# P218 — Liste et fiche des cabinets bilingues

43 clés fr/en couvrent la liste des cabinets, sa recherche, les états vides,
la fiche, le portefeuille, l'abonnement, les actions et les noms de tableaux.
Les messages de suspension et de réactivation suivent la langue ; les montants
sont affichés selon la langue. Les fonctions expliquant les états vides ont un
paramètre de langue facultatif final, français par défaut ; elles continuent à
citer la recherche et à distinguer absence de cabinet et absence de résultat.

Noms, coordonnées, codes fiscaux, plans, actions, calculs et données restent
inchangés ; les dates conservent leur format existant. Les autres écrans admin
et le reste de la plateforme restent à traduire. Le compteur d'accents reste à
1 598 : il s'agit d'une mesure partielle qui ne prouve pas la couverture réelle.

`npm run verify` vert : 209 fichiers, 2 147 tests, build 2 852,66 kB (gzip
809,93 kB). Trois mutants sur la suite entière : nom du tableau figé (2 rouges),
titre figé (2), recherche omise du diagnostic (3), puis restauration. Tests
FR/EN, liste et fiche au rendu, états vides, paramètres et absence d'écriture.
