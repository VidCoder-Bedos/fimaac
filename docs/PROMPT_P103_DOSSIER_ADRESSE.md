# P103 — Un dossier de pièces a son adresse

## Constat
Le registre (point 13) laissait ce reste, écrit noir sur blanc : « les
**sous-vues qui ne sont pas des `Tabs`** (filtres) restent **hors URL** ».

C'est exactement l'état de l'écran Documents : le dossier ouvert est un
`useState` (`{ exercise?, month?, folder?, toclass? }`, `src/pages/Documents.tsx`
l. 56). Conséquences mesurables :

- recharger la page ramène à « aucun dossier » — la bibliothèque entière ;
- impossible d'envoyer à un collègue « les factures d'achat de mars 2026 de ce
  dossier » : le lien mène à la racine ;
- le bouton Retour du navigateur ne revient pas au dossier précédent, puisqu'il
  n'a jamais été une entrée d'historique.

Les onglets, eux, sont dans l'URL depuis la P77/P92/P97 — l'incohérence se voit
dans le même produit : un onglet se partage, un dossier non.

## Décisions
1. **Trois paramètres, trois validations** : `?exercice=2026`, `?mois=3`,
   `?dossier=achat`. Le mois doit être un entier de 1 à 12, le dossier un
   identifiant de dossier réel ; une valeur inconnue est **ignorée** (retour à
   la racine), jamais une erreur.
2. **Le défaut ne s'écrit pas** : la racine reste une URL propre, comme pour
   l'onglet par défaut (P77).
3. **Les autres paramètres survivent** : écrire un dossier ne détruit ni
   `?onglet=` d'un autre écran, ni rien d'autre (principe de la P77).
4. **« À classer » reste une vue, pas un dossier** : elle garde son intention
   (`?a_classer=1`, P102) et son état local — c'est une boîte de réception, pas
   une adresse de dossier. Cela évite aussi qu'un paramètre d'intention et un
   paramètre d'état se réécrivent en boucle.
5. **La mécanique d'URL reste écrite une fois** : les fonctions de lecture et
   d'écriture sont pures (`filtresUrl.ts`), le hook vit à côté de
   `useOngletUrl` (la garde de la P82 interdit un second `setParams` ailleurs).

## Périmètre
- `src/lib/filtresUrl.ts` (nouveau, pur) : `lireDossier`, `ecrireDossier`.
- `src/lib/useOngletUrl.ts` : `useDossierUrl`.
- `src/pages/Documents.tsx` : dossier piloté par l'URL, « À classer » en local.
- `src/lib/__tests__/dossierUrl.test.ts`.

Hors périmètre : les filtres du journal et des autres écrans (même mécanique,
lots séparés) · l'état de l'arbre déplié (ce n'est pas une adresse) · la
recherche `q` (frappe, pas navigation).

## Critères d'acceptation
1. `?dossier=achat&mois=3&exercice=2026` ouvre ce dossier au chargement ; les
   pièces affichées sont celles de ce dossier.
2. Une valeur invalide (`?mois=42`, `?dossier=inexistant`) retombe sur la racine
   sans erreur.
3. La racine n'écrit aucun paramètre (URL propre).
4. Aller dans un dossier ajoute une entrée d'historique (le Retour revient au
   dossier précédent).
5. Les autres paramètres de l'URL sont conservés.
6. Cycle complet vert, `audit:aria` 0 anomalie.
