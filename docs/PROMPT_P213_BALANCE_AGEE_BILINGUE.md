# P213 — Balance âgée bilingue

L'onglet balance âgée suit la langue du dossier : 12 clés × 2 pour ses libellés,
états vides, alertes, options et noms accessibles. Les tranches et les trois
verdicts de rapprochement sont localisés avec les montants, ainsi que les motifs
constatés de lettrage et d'imputation. Les tiers, codes de comptes, montants,
nombres de lignes et explications restent présents.

Les fonctions pures acceptent la langue en dernier paramètre, facultatif et
français par défaut. Les calculs, seuils, filtres, identifiants et exports CSV
ne changent pas : les en-têtes CSV restent français. Les données libres ne sont
pas traduites. Le total d'accents des écrans passe de 1 699 à 1 681 ; cet
indicateur ne mesure ni les mots sans accent ni les libellés dynamiques.

L'écran FEC, la conformité et de nombreux autres écrans restent à traduire ;
ce lot ne signifie pas que toute la plateforme est bilingue.

`npm run verify` vert : 204 fichiers, 2 132 tests, build 2 827,54 kB (gzip
803,12 kB). Trois mutants sur la suite complète : nom de tableau figé 5 rouges,
nombre de lignes omis 1 rouge, compte collectif omis 1 rouge ; restaurés.
Gardes historiques adaptées aux clés traduites sans perdre leurs assertions de
sens. Tests de rendu réel et de préservation des partitions et données.
