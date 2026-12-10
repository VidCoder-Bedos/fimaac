# P216 — Vue d'ensemble de l'administration bilingue

La vue d'ensemble de l'administration et le sélecteur de logo partagé utilisent
21 clés fr/en : titres, compteurs, états des cabinets, activité, message de
fichier trop volumineux et nom du champ de fichier. Les montants de MRR sont
formatés selon la langue choisie ; les identifiants, les actions, les calculs,
les noms et les contenus d'audit libres ne changent pas. La date d'activité
utilise toujours le format existant. Les autres pages d'administration et le
reste de la plateforme restent à traduire.

La garde d'accents descend de 1 607 à 1 606 ; elle ne mesure ni toutes les
chaînes ni les contenus dynamiques. `npm run verify` : 207 fichiers, 2 142 tests
et build vert (2 843,23 kB ; gzip 807,93 kB). Deux mutants exécutés sur la
suite complète, nom du champ de logo figé et titre figé : deux tests rouges
pour chacun, puis fichiers restaurés. Les tests vérifient aussi les paramètres
et l'absence d'écriture lors du rendu.
