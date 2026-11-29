# P80 — Réparer un compte, pas une ligne

> Prompt archivé avant exécution, 28/11/2026. Lot P80.

## Le constat

La P78 avait livré le balayage et l'avait écrit dans son « reste » : « pas de
correction **en masse** du balayage (une ligne à la fois, volontaire) ». Sur un
dossier repris, un compte fautif porte non pas une ligne mais des dizaines : la
démonstration en compte **62** (toutes sur des pièces validées). Corriger à la
main, ligne par ligne, dans une table paginée, c'est une punition — donc ce
n'est pas fait, donc la faute reste. Une réparation qui coûte trop cher n'est
pas une réparation.

## La décision

**Le compte est l'unité de travail.** `reparerTiersDuCompte(companyId,
accountId, thirdPartyId | null)` :

| Cas | Comportement |
|---|---|
| `thirdPartyId` fourni | vérifie la compatibilité **une fois** (`incoherencesTiers`, règle P76) puis rattache **toutes** les lignes incohérentes du compte à ce tiers |
| `null` | détache le tiers de **toutes** les lignes incohérentes du compte (elles rejoignent « Tiers manquants ») |
| aucune ligne incohérente | refus explicite : « rien à réparer » — pas un succès vide |
| tiers d'une autre société, compte de tiers d'une autre société | refus |

Ce qui n'est **jamais** touché : une ligne cohérente du même compte. Le
décompte est établi avant la mutation (la file de `mutate` rendrait 0 sinon —
leçon de la P14), et une **seule** trace d'audit `REPARE_TIERS_MASSE` résume le
geste.

À l'écran (onglet **Tiers** › « Rattachements incohérents »), les lignes sont
désormais **groupées par compte** : en-tête (compte, nombre de lignes, nature
attendue), sélection d'un tiers **éligible** (`tiersEligibles`, P75), boutons
*Tout corriger (n)* et *Tout détacher (n)*, puis le détail ligne à ligne avec
les réparations unitaires de la P78 (conservées).

## Le garde-fou

`src/lib/__tests__/reparationMasse.test.ts` (7 tests) :

- deux pièces fautives sur `4011` + une pièce saine → détachement de masse :
  **2** lignes réparées, la pièce saine garde son fournisseur, balayage vide ;
- rattachement de masse à un tiers compatible : **2** lignes, balayage vide ;
- tiers incompatible → refus, **0** ligne touchée, les deux fautes restent ;
- compte sans incohérence → refus « rien à réparer » (pas de faux succès) ;
- autre société → refus, et le dossier fautif reste intact ;
- **une seule** trace `REPARE_TIERS_MASSE`, qui dit « 2 ligne(s) » ;
- garde-fou de source : l'écran appelle `reparerTiersDuCompte`, l'action utilise
  `motifIncoherenceLigne` et ne recopie pas `tierCompatibleAvecCompte`.

## Ce qui n'est pas fait

- Pas de sélection **à la carte** (des lignes cochées dans plusieurs comptes) :
  l'unité reste le compte, volontairement ;
- pas de réparation des lignes d'un compte avec **plusieurs** tiers légitimes
  (un compte collectif peut porter plusieurs auxiliaires : c'est le cas de
  `4011` avec deux fournisseurs) — la réparation de masse suppose donc un tiers
  commun, ce qui est faux dès qu'un compte porte plusieurs auxiliaires
  distincts ; le détail ligne à ligne reste le chemin sûr dans ce cas ;
- pas de DOM de test.
