# P76 — Une règle d'écran n'est pas une règle de dossier

> Prompt archivé avant exécution, 28/11/2026. Lot P76.

## Le constat

La P75 a retiré le client de la liste d'un compte fournisseur — **dans la
liste déroulante**. L'action, elle, n'a jamais rien vérifié : `addEntry` et
`updateEntry` acceptaient n'importe quel `tierId` sur n'importe quel compte.
Mesure faite en écrivant le test : une écriture `4011` (fournisseur) portant le
tiers `CLI001` (client) était **enregistrée sans un mot**. La cohérence
tiers/compte était une règle d'interface, donc contournable par tout autre
chemin (import, action directe, reprise de données) — et un client sur un compte
fournisseur fausse la balance auxiliaire et le FEC sans se voir.

## La décision

**La règle est vérifiée là où l'écriture naît.** `thirdParties.ts` gagne
`incoherencesTiers(lignes, tiers)` — pur — qui rend un motif par ligne fautive :

| Cas | Motif |
|---|---|
| tiers inconnu du dossier | « Ligne *n* : tiers inconnu du dossier (*id*). » |
| tiers sur un compte non-tiers | « … le compte 6051 n'est pas un compte de tiers — un tiers ne se rattache qu'à un compte 40x ou 41x. » |
| tiers d'une autre nature | « … le tiers CLI001 (client) ne peut pas être rattaché au compte 4011 (compte fournisseur). » |

`addEntry` refuse (notification + `""`), `updateEntry` refuse (`{ok: false,
error}`), et les deux appellent **la même** fonction : le module des tiers reste
le seul endroit où la compatibilité est définie (`tierCompatibleAvecCompte`,
P75).

Ce qui reste permis, volontairement :

- une ligne de tiers **sans** tiers (écritures anciennes modifiables — P75) ;
- l'affectation en masse depuis l'écran Comptabilité d'un tiers d'un autre
  collectif (un dossier repris doit pouvoir rattacher un auxiliaire
  historique, avec une trace d'audit).

## Le garde-fou

`coherenceTiers.test.ts` : accepte ce qui s'accorde (4011/F1, 4111/C1, ligne
sans tiers), refuse le croisement en nommant ligne, tiers, compte et nature,
refuse un tiers sur un compte de gestion, refuse un tiers inconnu, nomme les
lignes fautives quand il y en a plusieurs ; puis **l'action**, pas seulement la
fonction : `addEntry` refuse et ne crée **rien** (compteur d'écritures inchangé),
accepte le bon collectif, `updateEntry` refuse avec un motif ; et une garde sur
le source : deux appels à `incoherencesTiers`, aucune copie de la règle dans
`actions.ts`.

## Critères d'acceptation

- écriture `4011` + tiers client : **refusée**, aucune écriture créée ;
- écriture `4011` + tiers fournisseur : acceptée ;
- ligne `4011` sans tiers : acceptée (P75 conservée) ;
- tiers sur `6051` : refusée avec le motif « n'est pas un compte de tiers » ;
- tiers inexistant : refusé avec le motif « tiers inconnu » ;
- les 768 tests passent, dont les 762 antérieurs sans retouche ;
- dossier de démonstration inchangé (TVA 2 473 332, IS dû 201 900, actif =
  passif 27 960 921).

## Les vérifications

- `npx tsc --noEmit` : **0 erreur**.
- `npx vitest run` : **768/768** (76 fichiers, 6 nouveaux ; les 762 antérieurs
  passent sans retouche).
- `npx vite build` : **12,21 s** (2 491,42 kB, +0,78 kB).
- `npm run check:conflicts` : propre.
- Dossier de démonstration inchangé : TVA 2 473 332, IS dû 201 900, crédit
  318 100, actif = passif 27 960 921.

## Ce qui reste ouvert

- **L'import d'écritures ne porte pas de tiers** : il crée des lignes sans
  `tierId`, donc la règle ne s'y applique jamais — c'est cohérent avec la P75
  (le rattachement se fait après), mais cela signifie qu'aucun import ne peut
  être refusé pour ce motif.
- **L'affectation en masse reste permissive** : `assignThirdPartyToAccount`
  accepte un tiers d'un autre collectif, avec trace. Assumé, non vérifié par
  test de cohérence.
- **Les écritures déjà fausses ne sont pas détectées** : le contrôle porte sur
  ce qui s'écrit, pas sur ce qui est écrit. Un balayage du stock existant
  (comme `missingThirdPartyLines`) serait le lot suivant.
