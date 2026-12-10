# P220 — Journal d'audit bilingue

16 clés fr/en couvrent le titre, la recherche, les noms accessibles, le tableau,
le résultat de la vérification et l'explication des limites de la chaîne. Les
trois motifs connus de rupture sont localisés à l'affichage avec leurs numéros ;
un motif inconnu est conservé. Les recherches continuent d'inclure les libellés
des deux langues et les codes machine. Le moteur SHA-256, l'ordre, les données,
le filtre et le contenu libre des traces ne changent pas ; les dates conservent
leur format existant. La vérification détecte une altération locale mais ne
l'empêche pas et ne remplace pas un ancrage serveur.

Plafond d'accents 1 598 → 1 566 : mesure partielle. Le reste de l'administration
et d'autres écrans restent à traduire. `npm run verify` vert : 211 fichiers,
2 153 tests, build 2 857,91 kB (gzip 811,33 kB). Trois mutants sur la suite
entière : nom de tableau figé (3 rouges), explication de sécurité erronée (2),
numéro attendu omis (2), restaurés. Tests FR/EN, résultats réels de chaîne,
rendu, données intactes et ancienne garde de source adaptée à la clé bilingue.
