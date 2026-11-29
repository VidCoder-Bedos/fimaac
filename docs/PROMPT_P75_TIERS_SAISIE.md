# P75 — Le tiers ne se choisissait pas

> Prompt archivé avant exécution, 28/11/2026. Lot P75.

## Le constat

La P74 a fermé ses « restes ouverts » sur une phrase : « pas d'erreur au niveau
du **tiers** (ligne 401/411 sans tiers) ». En allant la traiter, le vrai défaut
apparaît, plus haut :

```tsx
const isTier = l.accountId === "411" || l.accountId === "401";
```

Le plan du dossier porte **4011** et **4111**. Cette égalité ne matche donc
jamais : **le sélecteur de tiers ne s'affichait pas** dans la saisie
d'écriture. Mesure :

| Constat | Valeur |
|---|---|
| Lignes de tiers sans auxiliaire dans la démonstration | **62** (38 en 4011, 24 en 4111) |
| Moyen de les rattacher depuis la saisie | **aucun** (sélecteur jamais rendu) |
| Tiers proposés quand on corrige le test d'égalité, avec `tiersForAccount` | **3** sur un compte fournisseur — dont le client CLI001 |

Le contrôle du FEC comptait donc 62 lignes que l'écran de saisie ne permettait
pas de corriger, et la première correction naïve proposait de rattacher un
client à un compte fournisseur.

## La décision

**Un compte de tiers se reconnaît par sa règle, pas par une égalité recopiée.**
La saisie utilise `isThirdPartyAccount` (40x / 41x) — la même règle que le FEC et
que l'écran Comptabilité.

**Les options proposées sont les tiers compatibles.** `thirdParties.ts` gagne
`tierCompatibleAvecCompte` (même collectif, sinon même nature) et
`tiersEligibles` (les compatibles, triés par nom), tandis que `tiersForAccount`
garde son rôle : liste **complète et classée** pour l'affectation en masse, où un
dossier ancien peut avoir besoin d'un tiers d'un autre collectif. Deux usages,
une seule définition de la compatibilité.

**La ligne de tiers sans tiers est signalée, pas refusée.**
`avertissementsLignes` rend un message par ligne concernée (« sans auxiliaire,
cette ligne manquera à la balance auxiliaire et le FEC la signalera »), affiché
en ambre sous le sélecteur, en `role="status"` : il n'empêche pas d'enregistrer,
parce que refuser bloquerait la correction des écritures anciennes — celles-là
mêmes qu'il faut pouvoir ouvrir.

## Le garde-fou

- `erreursChamps.test.ts` : un avertissement pour la ligne 4011 sans tiers, aucun
  avec tiers, aucun sur 6051, aucun sans montant ; et **pas d'erreur bloquante**
  de champ « tiers » ; garde sur le source : `isThirdPartyAccount`, `tiersEligibles`,
  ancrage `data-ligne="n-tiers"`, et l'égalité `=== "411"` **absente**.
- `thirdParties.test.ts` : sur la démonstration, `tiersEligibles` propose **2**
  fournisseurs (FOU001, FOU002) sur 4011 et **1** client (CLI001) sur 4111, là où
  `tiersForAccount` en liste **3** pour l'affectation.

## Critères d'acceptation

- le sélecteur de tiers apparaît sur toute ligne 40x/41x (4011, 4111, 401, 411) ;
- sur 4011 : **2** options (fournisseurs), pas 3 ;
- sur 4111 : **1** option (client) ;
- une ligne 4011 sans tiers affiche un avertissement ambre et reste enregistrable ;
- un compte sans tiers au collectif le dit explicitement (« Aucun tiers au
  collectif 4011 dans ce dossier. ») au lieu d'un menu vide ;
- les 762 tests passent, dont les 759 antérieurs sans retouche ;
- dossier de démonstration inchangé (TVA 2 473 332, IS dû 201 900, actif =
  passif 27 960 921).

## Les vérifications

- `npx tsc --noEmit` : **0 erreur**.
- `npx vitest run` : **762/762** (75 fichiers, 3 nouveaux : 2 dans
  `erreursChamps`, 1 dans `thirdParties` ; les 759 antérieurs passent sans
  retouche).
- `npx vite build` : **12,41 s** (2 490,64 kB, +1,09 kB).
- `npm run check:conflicts` : propre.
- Dossier de démonstration inchangé : TVA 2 473 332, IS dû 201 900, crédit
  318 100, actif = passif 27 960 921.

## Ce qui reste ouvert

- **Les 62 lignes existantes ne sont pas corrigées** : elles restent traitables
  par l'écran Comptabilité (affectation en masse), pas par cette saisie. Le
  message de ligne le dit, il ne les répare pas.
- **Aucun contrôle de cohérence type/compte au moment de l'enregistrement** : un
  tiers client saisi sur 4011 serait accepté par `addEntry` (l'option n'est plus
  proposée, mais l'API ne vérifie rien).
- **Pas de DOM de test** : l'affichage du sélecteur est vérifié par le source,
  pas par un rendu.
