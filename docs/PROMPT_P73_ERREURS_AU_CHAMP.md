# P73 — L'erreur se dit à l'endroit où elle se corrige

> Prompt archivé avant exécution, 28/11/2026. Lot P73.

## Le constat

Audit (§E, point 12) : « empiler les erreurs de formulaire au niveau du champ
(aujourd'hui une notification globale) ». Mesure faite sur la saisie
d'écriture — le formulaire le plus long du produit :

- `validate()` vérifiait **quatre** choses (journal, libellé, deux lignes
  valables, imputabilité) et rendait **la première** en échec ;
- le message s'affichait dans **un** bandeau, sous le tableau des lignes et
  **après** le bouton « Enregistrer » : rien ne disait *quel* champ corriger ;
- correction d'un champ → `setError(null)` global, qui effaçait aussi les
  erreurs des autres champs (elles n'existaient pas encore, mais l'écran ne
  pouvait pas en porter plusieurs).

Trois écrans portent encore un message d'erreur global (`EntryEditor`, `Auth`,
`WorkbookExtractor`) ; la saisie d'écriture en concentrait **6** des 12 messages
`setError` du produit.

## La décision

**Le champ porte son erreur ; le bandeau ne garde que ce qui n'a pas de champ.**

- `src/lib/erreursChamps.ts` (pur, sans DOM) : `erreursEcriture(saisie)` rend
  **toutes** les erreurs, dans l'ordre de lecture (`date`, `journal`, `label`,
  `lignes`), avec un message qui dit le chiffre (« 1 pour l'instant »).
- `Field` (dans `ui.tsx`) accepte une prop `error` : il clone le contrôle avec
  `aria-invalid="true"` et le décrit avec l'erreur (`aria-describedby`), et pose
  le message **sous** le champ avec `role="alert"`.
- `EntryEditor` : chaque champ porte un point d'ancrage (`data-champ`), le
  premier champ invalide **reçoit le focus**, et l'erreur d'un champ s'efface
  quand on le corrige (`oublierErreur`). Le bandeau reste pour les refus du
  moteur (compte non imputable, TVA, exercice clos) et pour `addEntry`.
- Les champs sont validés **à l'enregistrement**, brouillon comme écriture
  validée : une écriture sans journal ni lignes n'est pas une écriture. Le
  contrôle sémantique (`isEntryValidatable`) reste réservé au statut « validée ».

## Le garde-fou

`erreursChamps.test.ts` : toutes les erreurs à la fois (3 d'un coup, là où
l'écran n'en montrait qu'une), ordre de lecture, saisie complète sans erreur,
ligne sans compte ou à zéro qui ne compte pas (message chiffré), et garde sur le
source : les quatre points d'ancrage existent, `Field` porte `aria-invalid` et
`role="alert"`, et le bandeau **ne reçoit plus** d'erreur de champ.

## Critères d'acceptation

- saisie vide (journal, libellé, lignes) → **3** erreurs affichées, pas 1 ;
- l'ordre d'affichage suit celui de la lecture, pas celui du code ;
- le premier champ invalide reçoit le focus ;
- une ligne sans compte ou à montant nul ne compte pas, et le message donne le
  nombre de lignes utiles ;
- les 755 tests passent, dont les 749 antérieurs sans retouche ;
- dossier de démonstration inchangé (TVA 2 473 332, IS dû 201 900, actif =
  passif 27 960 921).

## Les mesures

| Cas | Avant | Après |
|---|---|---|
| Saisie sans journal, sans libellé, sans lignes | **1** message (le premier), en bas de la modale | **3** messages, sous leurs champs |
| Ordre des messages | ordre du code (`return` en cascade) | ordre de lecture : date → journal → libellé → lignes |
| Focus | aucun | premier champ invalide |
| Ligne sans compte / à zéro | « Au moins deux lignes… » | « … (1 pour l'instant) » — le chiffre est donné |
| Correction d'un champ | effacement global | l'erreur du champ corrigé disparaît, les autres restent |
| Accessibilité | texte voisin | `aria-invalid`, `aria-describedby`, `role="alert"` |

## Les vérifications

- `npx tsc --noEmit` : **0 erreur**.
- `npx vitest run` : **755/755** (75 fichiers, 6 nouveaux ; les 749 antérieurs
  passent sans retouche).
- `npx vite build` : **9,64 s** (2 487,51 kB, +1,37 kB).
- `npm run check:conflicts` : propre.
- Dossier de démonstration inchangé : TVA 2 473 332, IS dû 201 900, crédit
  318 100, actif = passif 27 960 921.

## Ce qui reste ouvert

- **Deux écrans gardent un message global** : `Auth` (connexion, où il n'y a
  qu'un champ en cause à la fois) et `WorkbookExtractor` (analyse de fichier,
  où l'erreur porte sur le fichier entier). Les deux sont défendables, mais ne
  sont pas traités ici — et le registre le dit.
- **La ligne elle-même n'a pas d'erreur de champ** : une ligne fautive est
  signalée au niveau du tableau (« 1 pour l'instant »), pas sur la ligne
  concernée. Descendre d'un cran demande de valider chaque ligne (compte
  imputable, débit et crédit exclusifs) et de marquer les `<tr>`.
- **Aucun test de rendu** : le projet n'a pas de DOM de test (`@testing-library`
  absent), donc ce qui est vérifié est la fonction pure et le source, pas le
  comportement visuel du focus.
