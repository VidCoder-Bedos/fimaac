# P212 — Aperçu, auxiliaire et échéancier bilingues

Trois onglets de l'écran Éditions (aperçu, grand livre auxiliaire, échéancier)
et leur navigation suivent la langue : 37 clés × 2, montants et milliards
abrégés, avertissements de retard et noms accessibles. Types, filtres, codes,
valeurs, dates, fonctions d'export et noms de fichiers restent inchangés. Les
exports CSV/FEC restent au format existant, y compris leurs en-têtes français.
Les données libres (noms et libellés) ne sont pas traduites.

La balance âgée et l'export FEC à l'écran restent à traduire, notamment leurs
diagnostics calculés ; Conformité et les autres pages restent également à faire.
Le compteur d'accents des écrans passe de 1 733 à 1 699, sans prétendre mesurer
les mots français sans accent ni les chaînes issues des moteurs.

`npm run verify` vert : 203 fichiers, 2 127 tests, build 2 824,98 kB (gzip
802,14 kB). Deux mutants sur la suite complète : nom accessible de l'échéancier
figé en français (5 rouges), statut de retard non traduit (2 rouges), restaurés.
Tests de rendu réel, données préservées et fonctions d'export inchangées.
