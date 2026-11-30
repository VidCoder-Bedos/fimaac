# P84 — Une règle de cabinet ne se répète pas dans chaque dossier

> Prompt archivé avant exécution, 28/11/2026. Lot P84.

## Le constat

La P79 a donné à **un dossier** le droit d'exiger un tiers avant validation, et
elle l'a écrit : « Pas de politique au niveau cabinet (organisation) : elle est
par dossier ». Or c'est exactement l'inverse de l'usage : un cabinet applique la
même règle de tenue à ses cinquante dossiers. La régler cinquante fois, c'est ne
pas la régler — et un dossier oublié passe entre les mailles. Deuxième constat,
sur la démonstration : le dossier de test appartient bien à un cabinet
(organisation), mais rien dans l'application ne relie une règle de tenue au
cabinet.

## La décision

**La politique se résout : dossier d'abord, cabinet ensuite, silence sinon.**

| Élément | Rôle |
|---|---|
| `src/lib/politiqueTiers.ts` (nouveau) | `politiqueTiersDe(societe, organisation)` → `{ exige, origine }` où l'origine vaut `dossier`, `cabinet` ou `aucune` ; `libelleOrigine` pour l'affichage |
| `Organization.exigerTiersALaValidation?` | politique par défaut du cabinet |
| `setExigerTiersCabinet(orgId, valeur)` | règle le cabinet **une fois** ; activation **refusée** si un dossier **héritier** porte déjà des pièces validées sans auxiliaire, avec les noms et les comptes ; trace `POLITIQUE_TIERS_CABINET` |
| `setExigerTiers(companyId, valeur \| null)` | `null` = effacer la surcharge du dossier et **revenir à l'héritage** |
| `setEntryStatus(…, "validated")` | lit la résolution (`politiqueTiersDe`), plus un champ isolé |

Règle de préséance, écrite et testée : un réglage **explicite** du dossier
(`true` comme `false`) prime sur le cabinet. Un dossier qui a dit « non » ne se
fait pas forcer la main par un changement de cabinet — sinon la règle serait
imprévisible.

À l'écran : Paramètres › Organisation porte la carte **« Politique de tiers du
cabinet »** (nombre de dossiers héritiers, nombre de surcharges, refus motivé à
l'activation) ; Comptabilité › Tiers affiche un badge d'origine — *réglé sur ce
dossier* / *hérité du cabinet* / *aucune règle* — et, quand le dossier surcharge,
un lien **« Revenir au réglage du cabinet »**.

## Le garde-fou

`src/lib/__tests__/politiqueCabinet.test.ts` (8 tests) :

- résolution : dossier vrai sur cabinet faux → dossier ; dossier faux sur
  cabinet vrai → dossier (le « non » explicite tient) ; dossier muet → cabinet ;
  silence → `aucune` ; rien du tout → `aucune` ;
- les trois libellés d'origine disent bien « ce dossier », « hérité du cabinet »,
  « signale sans bloquer » ;
- sur la démonstration, **activer au cabinet est refusé** : « …dossier(s)
  héritier(s)… (SARL Technologie Lomé…) », et le réglage ne bouge pas ;
- désactivation acceptée et tracée `POLITIQUE_TIERS_CABINET` ;
- cabinet actif + dossier héritier → une pièce sans auxiliaire est **refusée** à
  la validation (statut `draft` conservé) ;
- cabinet actif + dossier qui a dit `false` → la même pièce **passe** ;
- `setExigerTiers(cid, null)` efface la surcharge (champ `undefined`) et l'écran
  affiche le retour à l'héritage ;
- garde-fou de source : `actions.ts` appelle `politiqueTiersDe` **et**
  `setExigerTiersCabinet`, l'écran des réglages porte la carte du cabinet.

Le garde-fou de la P79 a été **mis à jour**, pas affaibli : il vérifiait que
`missingThirdPartyLines` était appelé « à moins de 1 200 caractères » de
`setEntryStatus` ; la résolution ajoute deux lignes, donc le test regarde
désormais **le corps de la fonction** (4 000 caractères à partir de sa
déclaration) au lieu d'une distance arbitraire.

## Ce qui n'est pas fait

- Pas de politique par **type de dossier** (secteur, taille) ni par exercice ;
- un dossier ne peut pas hériter *puis* surcharger partiellement (la surcharge
  est un booléen, pas un jeu de règles) ;
- pas de déblocage exceptionnel par pièce (rien de tracé dans ce sens) ;
- les 62 pièces validées de la démonstration restent à compléter : c'est ce qui
  empêche d'activer la règle au cabinet, et le refus le dit.
