# P74 — La ligne fautive se nomme elle-même

> Prompt archivé avant exécution, 28/11/2026. Lot P74.

## Le constat

La P73 avait posé l'erreur sous le champ, mais s'arrêtait au **tableau** : une
saisie de six lignes dont deux sont fautives recevait le message « Au moins deux
lignes avec un compte et un montant (4 pour l'instant) ». Ce compteur ne désigne
personne : il faut relire les six lignes des yeux pour trouver les deux qui
manquent.

Mesure avant ce lot, sur une saisie à quatre lignes — une complète, une sans
compte mais avec un montant, une avec compte mais sans montant, une avec un
montant illisible (`abc`) :

- messages affichés : **1** (« au moins deux lignes… », faux puisque deux lignes
  valent 4 000 et 4 000) ;
- lignes désignées : **0** ;
- montant illisible `abc` lu comme **0**, sans un mot.

## La décision

**Descendre d'un cran : le tableau ne compte plus, il nomme.** `erreursChamps.ts`
gagne `erreursLignes(lignes)` — pur, testable sans DOM — qui rend, pour chaque
ligne renseignée :

| Règle | Message |
|---|---|
| montant sans compte | « Ligne *n* : un montant sans compte ne peut pas être imputé. » |
| compte sans montant | « Ligne *n* : ce compte n'a ni débit ni crédit. » |
| montant négatif | « … le sens est donné par la colonne (débit ou crédit). » |
| montant illisible | « … le débit « abc » n'est pas un montant lisible. » |
| débit **et** crédit | « … une ligne porte soit un débit, soit un crédit — pas les deux. » |

Une ligne **vierge** n'a aucune erreur (accueillir une ligne vide par un
reproche serait du bruit) ; les erreurs sortent par numéro de ligne affiché
(1-based, comme l'utilisateur compte), puis compte avant montant.

`EntryEditor` : chaque contrôle de ligne porte un point d'ancrage
(`data-ligne="2-compte"`), le message s'affiche **sous la cellule** en
`role="alert"`, la cellule passe `aria-invalid`, et le focus va **d'abord** à la
ligne fautive — avant les erreurs d'en-tête. Les erreurs de ligne n'apparaissent
qu'après une **tentative** d'enregistrement : pas de reproche pendant la frappe.

## Le garde-fou

`erreursChamps.test.ts` (4 tests de plus, 10 au total) : ligne vierge muette,
montant sans compte nommé « Ligne 2 », les quatre familles de fautes avec leur
champ, l'ordre (numéro de ligne puis compte/montant), et une garde sur le source
qui vérifie l'ancrage des lignes **et** que le focus part bien de la ligne
fautive avant les champs d'en-tête.

## Critères d'acceptation

- saisie à quatre lignes ci-dessus → **3** messages de ligne (lignes 2, 3, 4),
  chacun sous sa cellule, plus aucun compteur trompeur ;
- une ligne vierge ne produit aucune erreur ;
- `abc` n'est plus lu comme 0 : il est **signalé** ;
- le focus va à la première ligne fautive ;
- les 759 tests passent, dont les 755 antérieurs sans retouche ;
- dossier de démonstration inchangé (TVA 2 473 332, IS dû 201 900, actif =
  passif 27 960 921).

## Les vérifications

- `npx tsc --noEmit` : **0 erreur**.
- `npx vitest run` : **759/759** (75 fichiers, 4 nouveaux ; les 755 antérieurs
  passent sans retouche).
- `npx vite build` : **12,79 s** (2 489,55 kB, +2,04 kB).
- `npm run check:conflicts` : propre.
- Dossier de démonstration inchangé : TVA 2 473 332, IS dû 201 900, crédit
  318 100, actif = passif 27 960 921.

## Ce qui reste ouvert

- **Pas d'erreur au niveau du tiers** : une ligne 401/411 sans tiers choisi
  reste acceptée par l'écran (le backend la refuse parfois, dans un bandeau).
- **Pas de DOM de test** : ce qui est vérifié est la fonction pure et le source,
  pas le rendu du message sous la cellule.
- **`Auth` et `WorkbookExtractor`** gardent un message global (assumé en P73).
