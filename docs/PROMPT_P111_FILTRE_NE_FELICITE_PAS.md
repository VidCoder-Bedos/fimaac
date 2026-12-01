# P111 — Un filtre ne félicite pas

## Constat
Depuis la P104, l'écran Obligations porte ses deux filtres dans l'adresse
(`?categorie=`, `?etat=`). Mais son état vide n'a pas suivi : il affiche, quoi
qu'il arrive, la même phrase —

```tsx
{filtered.length === 0 ? (
  <EmptyState icon={<CheckCircle2 />} title="Aucune obligation"
              description="Toutes les obligations sont à jour. 🎉" />
```

Trois situations très différentes y tombent :

1. le dossier n'a **aucune** obligation (entreprise ou exercice non choisi) —
   rien n'est « à jour », il n'y a rien ;
2. un **filtre** cache tout : `?etat=en_retard` sur un dossier sans retard, ou
   `?categorie=TVA` quand la TVA est trimestrielle — l'écran félicite alors que
   la liste est simplement filtrée, et l'utilisateur ne sait pas qu'il a un
   filtre actif (l'URL le dit, l'écran non) ;
3. tout est réellement terminé — le seul cas où la phrase est vraie.

C'est exactement le défaut corrigé en P105 pour la bibliothèque de modèles
(« Tous les modèles sont activés » affiché pour un filtre) ; il reste ici.

## Décisions
1. **Trois vides, trois phrases** : `raisonVideObligations` (pure) distingue
   « rien du tout » (le catalogue n'a rien produit : entreprise/exercice à
   vérifier), « rien ne correspond à ces filtres » (le filtre est **nommé**,
   le nombre d'obligations hors filtre est **donné**, et un bouton retire les
   filtres) et « tout est terminé » (là, et seulement là, la félicitation).
2. **Le filtre se nomme dans les mots de l'écran** : la catégorie et le statut
   sont dits avec leurs libellés, pas avec leurs identifiants d'URL.
3. **Aucune invention de chiffre** : le total vient des obligations réelles du
   dossier, pas d'une constante.
4. **Le geste suit le diagnostic** : le bouton « Retirer les filtres » écrit le
   défaut dans l'URL (donc la retire, P104) et rien d'autre.

## Périmètre
- `src/lib/videObligations.ts` (nouveau, pur) : `raisonVideObligations`.
- `src/pages/Obligations.tsx` : état vide de la matrice remplacé par la raison
  calculée (+ bouton), phrase « à jour » réservée au vrai cas.
- `src/lib/__tests__/videObligations.test.ts`.

Hors périmètre : le calendrier légal (« Sélectionnez une ou plusieurs
entreprises » est déjà juste) · les écrans vides qui dépendent du parcours
d'amorçage (`emptyStates.ts`, P24) · la façon dont les obligations sont
calculées (P64).

## Critères d'acceptation
1. Filtre actif qui ne laisse rien → « Aucune obligation ne correspond à ces
   filtres », les libellés du filtre, le total hors filtre, un bouton pour les
   retirer.
2. Dossier sans obligation → « aucune obligation » + la piste à vérifier, sans
   félicitation ni bouton.
3. Tout terminé, sans filtre → la félicitation, et elle seule.
4. Le bouton remet `all`/`all` (donc l'URL redevient propre) et rien de plus.
5. Cycle complet vert, `audit:aria` 0 anomalie.
