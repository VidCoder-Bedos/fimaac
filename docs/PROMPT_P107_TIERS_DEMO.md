# P107 — Une ligne de tiers porte un tiers, même en démonstration

## Constat
Mesuré sur la démonstration (`seedDatabase()`, société 1) : **67 lignes** de
compte collectif (40x/41x) non nulles, dont **5 seulement** portent un tiers —
**62 lignes sans auxiliaire**, réparties sur 2 comptes (4011, 4111) et 3 tiers
existants. Autrement dit, le dossier de démonstration viole la règle que le
produit applique (et refuse) à la saisie : *un compte de tiers exige un tiers
avant validation* (`src/lib/actions.ts` l. 383).

Conséquences mesurables, toutes visibles à l'écran :
- l'onglet **Tiers › Tiers manquants** ouvre la démo sur 62 lignes à réparer —
  un cabinet qui découvre le produit voit d'abord un chantier ;
- la **balance âgée** et le **FEC** ne peuvent expliquer aucun de ces
  mouvements (le FEC le dit lui-même : « 62 sans tiers identifié ») ;
- les tiers de démonstration ne servent à rien : 3 tiers pour 102 écritures,
  aucun client autre que « Société Alpha SARL ».

C'est le même défaut que la P98 (numérotation) et la P99 (périodes) : la
démonstration ne respecte pas la règle du produit, donc elle enseigne le
contraire de ce que le produit exige.

## Décisions
1. **La règle est appliquée par un module, pas à la main dans 62 lignes** :
   `attribuerTiersDemo` (pur) parcourt les écritures et rattache chaque ligne
   collective au tiers **que son libellé nomme**, sur le compte collectif
   correspondant. Aucune écriture existante, aucun tiers existant n'est écrasé.
2. **Un libellé doit nommer son tiers** : « Clients » ne nomme personne. Les
   libellés agrégés de l'historique deviennent `Clients — Société Alpha SARL`,
   `Fournisseurs — SDE`, etc., et l'historique **se répartit** entre quatre
   clients et six fournisseurs — la rotation des clients suit le mois, comme
   une facturation mensuelle réelle.
3. **Ce qui ne peut pas être attribué reste nommé comme tel** : les règlements
   de décembre portent le libellé `Fournisseurs (à ventiler)` et **restent sans
   tiers**. La démonstration doit montrer l'état « Tiers manquants » (règle de
   la P93) — mais une ligne, pas soixante-deux.
4. **Aucun montant ne bouge** : les lignes agrégées sont réparties à somme
   constante (la TVA d'achat est répartie au prorata des deux fournisseurs), et
   les totaux de la démonstration restent ceux des lots précédents.

## Périmètre
- `src/lib/tiersDemo.ts` (nouveau, pur) : `attribuerTiersDemo(entries, tiers)`.
- `src/lib/seed.ts` : six tiers de plus (3 clients, 3 fournisseurs de plus),
  libellés d'historique qui nomment le tiers, répartition des lignes agrégées,
  `Fournisseurs (à ventiler)` en décembre, application du module avant le retour.
- `src/lib/__tests__/tiersDemo.test.ts`.

Hors périmètre : la règle de validation elle-même (déjà en place, P37) · la
réparation groupée (P101) · les tiers des sociétés autres que la société 1 de
démonstration · la balance âgée par échéance (les tiers n'ont pas de facture
datée dans la démo).

## Critères d'acceptation
1. La démonstration ne laisse **qu'une** ligne sans tiers (4011, décembre), et
   son libellé dit qu'elle reste à ventiler.
2. Chaque ligne rattachée porte un tiers **du bon compte collectif** et dont le
   nom figure dans son libellé.
3. Aucune ligne déjà rattachée n'est modifiée ; aucune ligne de compte non
   collectif n'est touchée ; une ligne à montant nul reste ignorée.
4. Les totaux ne bougent pas : bilan équilibré, Σ débit = Σ crédit par écriture.
5. Le module est idempotent (deux passages = un passage).
6. Cycle complet vert, `audit:aria` 0 anomalie.
