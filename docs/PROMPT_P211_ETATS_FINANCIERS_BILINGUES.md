# P211 — Écran des états financiers bilingue

Les quatre onglets de l'écran `Financials` (résultat, bilan, régularisations,
assistant de clôture) suivent la langue du dossier. 61 clés supplémentaires et
les libellés partagés de la liasse couvrent postes, états et actions ; les
montants sont formatés selon la langue. Les six ratios et les prérequis connus
sont traduits à l'affichage, sans changer leurs calculs, statuts, liens ou codes.
Les codes d'onglet, types CCA/PCA/CAP/PAR, paramètres de l'écriture et filtres
sont inchangés. Les libellés libres des comptes, messages d'erreur des actions
et formulations dynamiques inconnues sont conservés et peuvent rester français.

Le reste du fichier `Financials.tsx` contient aussi les écrans Éditions et
Conformité : ils ne sont pas couverts par ce lot. Les autres écrans restent
également à traduire. Les avertissements et la mention d'absence d'API officielle
sont conservés. Le document imprimé reste celui du lot P210.

## Mesure et correction des lots précédents

Le thermomètre couvre `src/pages/*.tsx` **et** `src/components/*.tsx`. Les
documents P209/P210 indiquaient à tort que leurs composants n'y entraient pas :
les totaux observés sont corrigés à 1 848 puis 1 808 ; leurs plafonds n'avaient
pas été abaissés. Le présent lot retire 75 accents (Financials : 206 → 131) et
abaisse le plafond de 1 893 à **1 733**, total réellement mesuré après P211.
Ce compteur ne garantit pas à lui seul l'absence de français sans accent.

`npm run verify` vert : 202 fichiers, 2 125 tests, build 2 821,77 kB (gzip
801,51 kB). Trois mutants sur la suite complète : étape de clôture figée en
français 5 rouges, ratio manquant 3 rouges, nombre d'exercices omis 1 rouge.
Tous ont été restaurés. Les quatre onglets ont un test de rendu réel FR/EN.
