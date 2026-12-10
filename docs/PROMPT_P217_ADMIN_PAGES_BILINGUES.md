# P217 — Utilisateurs, annonces et données plateforme bilingues

Trois pages d'administration utilisent 49 clés FR/EN : tableau et filtres des
utilisateurs, formulaire et suivi des annonces, statistiques et sauvegarde de
la base. Les noms accessibles du tableau et des filtres décrivent désormais les
utilisateurs. Le message de succès affiche le titre saisi dans la langue
courante même si la préférence change après publication.

Les valeurs de filtres et d'audience, la publication, les données enregistrées,
les calculs et le contenu JSON exporté restent inchangés. Noms, notifications,
identifiants des collections et dates conservent leur format d'origine. Les
autres écrans d'administration et de la plateforme restent à traduire.

Plafond d'accents hors commentaires : 1 606 → 1 598 (mesure partielle).
`npm run verify` vert : 208 fichiers, 2 144 tests et build 2 847,81 kB (gzip
808,95 kB). Trois mutants exécutés sur la suite entière : nom de tableau figé,
bouton de publication figé, bouton d'export figé ; deux tests rouges pour chacun,
puis restauration. Tests de rendu FR/EN, paramètres, données et invariants.
