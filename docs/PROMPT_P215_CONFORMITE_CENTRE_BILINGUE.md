# P215 — Présentation du centre de conformité bilingue

Le centre de conformité utilise 41 clés × 2 : scores, catégories, tableaux,
statuts, actions, noms accessibles et explications. Les noms et diagnostics
connus des contrôles croisés (balance, TVA, paie, CNSS, banque, immobilisations)
sont traduits à l'affichage. Les nombres, niveaux, liens et fonctions d'action
ne sont pas modifiés ; les montants des colonnes suivent la langue du dossier.

Les anomalies enregistrées et leurs recommandations sont des données libres,
et les points calculés de la vue fiscale cabinet restent dans leur langue
d'origine. Un diagnostic croisé inconnu est aussi conservé ; une mention en
anglais le signale. Ce lot ne traduit pas les autres écrans de conformité ni
les autres pages, et ne valide pas la conformité des données.

Le plafond des accents hors commentaires passe de 1 653 à 1 607 ; ce compteur
ne mesure ni les mots sans accent ni les données dynamiques. `npm run verify`
vert : 206 fichiers, 2 140 tests, build 2 841,33 kB (gzip 807,34 kB). Trois
mutants sur la suite complète : nom accessible figé 4 rouges, contrôles non
traduits 1 rouge, nombre de transactions omis 1 rouge ; restaurés. Tests de
rendu et de conservation des données, niveaux et diagnostics inconnus.
