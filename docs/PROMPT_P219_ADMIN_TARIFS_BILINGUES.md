# P219 — Tarifs et revenus bilingues

22 clés fr/en couvrent l'écran des tarifs, les statistiques, l'édition du prix,
la répartition, les factures et le formulaire d'annonce existant. Les montants
et statuts suivent la langue. Le nom Essai et les caractéristiques connues des
plans sont localisés au rendu, sans toucher au catalogue ; un libellé inconnu
est conservé tel quel. Les identifiants, prix, calculs, opérations et données
libres restent inchangés. Ce lot ne modifie pas le fonctionnement des tarifs ni
l'accessibilité actuelle du formulaire d'annonce.

Le compteur d'accents reste à 1 598 : mesure partielle, pas une preuve de
couverture. Les autres écrans admin et le reste de la plateforme restent à
traduire. `npm run verify` vert : 210 fichiers, 2 150 tests, build 2 855,65 kB
(gzip 810,71 kB). Trois mutants sur la suite entière : nom de champ figé (2
rouges), bouton de modification figé (2), traduction incomplète d'une
caractéristique (1), puis restauration. Tests de rendu FR/EN, édition et
préservation des données et des libellés inconnus.
