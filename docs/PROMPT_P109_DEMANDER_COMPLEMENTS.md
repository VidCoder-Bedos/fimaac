# P109 — Une pièce incomplète se demande

## Constat
La P106 a établi qu'une pièce dont le **montant** ou la **date** n'a pas été lu
n'est pas « à confirmer » mais `incomplet`, et l'écran le dit désormais
(« Il manque le montant — à saisir à la main »). Le registre a gardé le reste,
mot pour mot : « `incomplet` n'a pas d'action en lot (« demander les montants
manquants aux clients ») ».

Mesuré sur la démonstration : 1 pièce `incomplet` (`FF-5061_BricoDepot.csv`,
montant coupé), et **aucun chemin** ne permet de la réclamer. Le cabinet a bien
un outil de demande de pièces (`createDocumentRequest`, P29 ; écran Demandes,
onglet « Demandes documentaires »), mais il faut le ressaisir à la main : choisir
la catégorie, la période, l'échéance, et réécrire dans le message quelles pièces
manquent de quoi. Le verdict existe, l'action qui en découle n'existe pas.

C'est la promesse du produit qui manque : un contrôle qui ne débouche sur aucun
geste ne sert qu'à constater.

## Décisions
1. **Le verdict produit la demande** : un module pur (`piecesIncompletes.ts`)
   transforme les pièces `incomplet` en **un brouillon de demande** — période,
   échéance, objet, corps du message nommant chaque pièce et ce qui lui manque.
   Aucune invention : le corps est construit à partir des champs réellement
   absents (`bilanConfiance(...).manque`).
2. **Une demande, pas une par pièce** : le cabinet réclame les compléments d'un
   coup ; la demande porte la période des pièces (mois + exercice) et
   l'échéance à sept jours, comme une relance ordinaire.
3. **La demande se voit avant de partir** : le bouton « Demander les
   compléments » ouvre une confirmation qui montre l'objet et le corps exacts ;
   rien ne s'envoie sans avoir été lu.
4. **Ce qui est complet ne se demande pas** : sans pièce `incomplet`, aucun
   bandeau, aucun bouton — l'écran ne fabrique pas une relance inutile.
5. **La demande entre dans le dossier par le geste existant** :
   `createDocumentRequest` (statut `sent`, audit `DOC_REQUEST`) — pas un second
   chemin d'écriture.

## Périmètre
- `src/lib/piecesIncompletes.ts` (nouveau, pur) : `piecesIncompletes`,
  `resumeManques`, `projetDeDemande`.
- `src/pages/Documents.tsx` : bandeau des pièces incomplètes (dans la vue
  courante), bouton de demande, modale de confirmation, création via
  `createDocumentRequest`.
- `src/lib/__tests__/piecesIncompletes.test.ts`.

Hors périmètre : l'envoi réel (le portail est simulé, P29) · la relance
automatique des demandes en retard · les pièces `illisible` (le service OCR
externe est en cause, pas le client).

## Critères d'acceptation
1. Sur la démonstration, une pièce `incomplet` produit une demande dont le corps
   cite son nom et « le montant ».
2. Le résumé annonce le nombre de pièces et, par famille, ce qui manque
   (« montant × 1 »).
3. La période de la demande suit les pièces (mois et exercice réels) ;
   l'échéance est à sept jours.
4. Aucune pièce incomplète → `projetDeDemande` rend `null`, l'écran n'affiche
   rien et ne peut rien envoyer.
5. La confirmation affiche l'objet et le corps avant l'envoi ; l'envoi crée une
   seule demande (`documentRequests` +1) et l'audit la trace.
6. Cycle complet vert, `audit:aria` 0 anomalie.
