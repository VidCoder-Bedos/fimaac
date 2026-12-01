# P100 — La confiance d'une pièce, c'est son champ le plus faible

## Constat
La P93 a livré la règle « ce qu'on lit à moitié se dit à moitié » : un champ
repéré par un motif faible sort en `uncertain`, avec son pourcentage. Restait,
écrit dans le journal de la P93 : afficher la confiance **chiffrée** de la pièce.

En le mesurant, le défaut n'est pas l'absence de chiffre, c'est le chiffre
choisi. L'écran affiche une **moyenne** (`ex.confidence`). Une pièce dont neuf
champs sont sûrs et dont la **date** est lue à 50 % affiche « 94 % » : la
moyenne excuse exactement le champ qui fait prendre un risque.

Second défaut, dans la liste des pièces : `read` ne comptait que les statuts
`read` et `manual`. Une pièce dont **tous** les champs étaient « à confirmer »
tombait donc dans la branche « Aucune donnée lisible — N zone(s) non déduite(s) »
alors que ses valeurs étaient affichées juste au-dessus. L'écran se contredisait
dans le même encart.

## Décisions
1. **Le verdict d'une pièce est celui de son pire champ.** Un seul `uncertain`
   suffit à dire « à confirmer », quelle que soit la moyenne.
2. **La moyenne reste affichée, jamais seule** : toujours accompagnée du champ
   le plus faible, nommé, avec son pourcentage.
3. **« Lu » veut dire lu** : `read`, `manual` **et** `uncertain` sont des
   lectures (les valeurs existent) ; `unreadable` et `missing` sont comptés à
   part et **ne tirent pas la moyenne** à zéro.
4. **Une phrase, pas un chiffre** : `bilanConfiance` rend une phrase prête à
   afficher, qui nomme toujours le champ qui décide.

## Périmètre
- `src/lib/confiancePiece.ts` (nouveau, pur) : `bilanConfiance`.
- `src/pages/Documents.tsx` : carte de pièce (compteurs + champ le plus faible,
  branche « aucune donnée lisible » corrigée) et diagnostic de l'extraction
  (moyenne + plus faible + phrase).
- `src/lib/__tests__/confiancePiece.test.ts`.

Hors périmètre : le calcul de la confiance d'un champ (P93, inchangé) · le seuil
de 70 (inchangé) · la pondération des champs selon leur importance comptable
(la date et le montant ne pèsent pas plus que la devise — sujet distinct, qui
demanderait une décision métier).

## Critères d'acceptation
1. Neuf champs à 100 % + une date à 50 % → verdict « à confirmer », moyenne 95,
   plus faible nommé « Date de la pièce (50 %) ».
2. Tous les champs sûrs → verdict « sur », plus faible nommé.
3. Illisibles et absents comptés à part, moyenne calculée sur les seules
   lectures.
4. Une pièce dont tous les champs sont « à confirmer » n'est plus dite
   « aucune donnée lisible ».
5. Cycle complet vert, `audit:aria` 0 anomalie.
