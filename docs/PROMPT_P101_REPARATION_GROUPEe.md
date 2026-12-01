# P101 — Réparer plusieurs groupes de tiers d'un coup, à la carte

## Constat
Le registre (point 16) laisse ce reste : « Reste : **sélection à la carte** entre
plusieurs comptes ».

Les trois PR précédentes ont rendu la réparation possible à trois échelles : la
ligne (P93), le couple (compte, tiers fautif) (P96) et le compte entier (P95).
Dans le dossier de démonstration, **62 lignes** sont fautives ; elles se
répartissent sur plusieurs comptes et plusieurs tiers posés à tort. Chaque
groupe se répare donc **un par un** : choisir un tiers, cliquer « Tout
corriger », recommencer. Rien ne permet de dire « ces trois groupes-là, avec ce
fournisseur, d'un geste ».

## Décisions
1. **Une case par groupe (compte, tiers fautif), pas par ligne.** C'est l'unité
   que le moteur sait réparer sans mentir (`reparerGroupeTiers`) ; cocher des
   lignes d'un même groupe n'ajouterait qu'un risque d'oubli.
2. **Le tiers de remplacement doit convenir à *tous* les comptes sélectionnés.**
   La liste ne propose que l'intersection des tiers éligibles ; si elle est
   vide, la barre le dit (« aucun tiers commun à ces comptes ») au lieu de
   réparer à moitié.
3. **Un refus est nommé.** Le bilan rend chaque groupe traité (avec son nombre
   de lignes) et chaque refus avec son motif — jamais un « OK » global.
4. **Le détachement se fait aussi en lot** : c'est l'autre issue prévue pour un
   tiers qui ne peut convenir à personne, et elle ne demande aucun choix.
5. **La réparation reste unitaire par groupe côté moteur** : la sélection ne fait
   qu'enchaîner les appels existants, sans nouvelle règle métier.

## Périmètre
- `src/lib/reparationGroupee.ts` (nouveau, pur).
- `src/pages/Accounting.tsx` — onglet Tiers, bloc « Rattachements incohérents » :
  cases à cocher, barre de sélection, bilan.
- `src/lib/__tests__/reparationGroupee.test.ts`.

Hors périmètre : l'écran « Tiers manquants » (P14/P29) · les règles de cohérence
(P91) et la politique de validation (P94/P99) · une sélection persistante entre
écrans.

## Critères d'acceptation
1. Chaque couple (compte, tiers fautif) porte une case nommée ; l'en-tête coche
   tous les groupes.
2. La barre annonce groupes et lignes sélectionnés, et ne propose que les tiers
   éligibles pour **tous** les comptes sélectionnés.
3. Si aucun tiers ne convient à l'ensemble, la barre le dit et n'offre que le
   détachement.
4. Le bilan nomme les groupes traités et les refus avec leur motif.
5. Cycle complet vert, `audit:aria` 0 anomalie.
