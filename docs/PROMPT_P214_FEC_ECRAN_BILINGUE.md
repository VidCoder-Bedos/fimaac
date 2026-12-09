# P214 — Écran FEC bilingue

L'onglet FEC suit la langue du dossier : 24 clés × 2, titres, périmètre,
statistiques, sélection de l'exercice, avertissement bloquant et tableau
accessible. Les onze contrôles connus et leurs détails connus sont traduits au
rendu sans toucher au rapport d'origine. Les comptes, identifiants, nombres,
dates, niveaux, détails non reconnus et données libres sont préservés. Dans la
liste des écritures déséquilibrées, le détail généré entre parenthèses reste en
français afin de préserver intégralement les numéros de pièce libres.

Le FEC téléchargé, ses 18 colonnes, noms et contenus ne changent pas. La
traduction ne certifie ni la conformité réglementaire ni la possibilité de
déposer un fichier signalé bloquant. Le français est le défaut. Les écrans de
conformité et de nombreuses autres pages restent à traduire.

Plafond des accents dans les écrans : 1 681 → 1 653, sans mesurer les chaînes
dynamiques ou mots sans accent. `npm run verify` vert : 205 fichiers, 2 136 tests,
build 2 834,18 kB (gzip 805,46 kB). Trois mutants sur la suite complète : nom
accessible figé 5 rouges, contrôles non traduits 1 rouge, nombre sans trace omis
1 rouge ; restaurés. Tests de rendu, contrôles réels et préservation du fichier.
