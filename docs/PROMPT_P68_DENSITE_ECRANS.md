# P68 — La densité des écrans : dix onglets, ce n'est pas une navigation

> Prompt archivé avant exécution, 28/11/2026. Lot P68.

## Le constat

Le registre (audit §D, point 13) le disait sans détour : « Densité des écrans —
jusqu'à 9 onglets ; cible ≤ 5 + sous-navigation ». Mesure faite sur le code :

| Écran | Onglets |
|---|---|
| Liasse | **10** |
| Comptabilité | **8** |
| Éditions, Fiscalité, Demandes | 5 (à la cible) |

Dix onglets sur une même ligne obligent le regard à balayer toute la largeur, et
le dernier (« Plan & écritures ») n'est jamais lu. Ce n'est pas un problème
d'esthétique : c'est un écran où l'on ne trouve pas ce qu'on cherche.

## La décision

**Deux niveaux, une seule vérité d'état.** Un composant `GroupedTabs` :

- une rangée de **groupes** (3 maximum), une rangée d'**onglets** pour le groupe
  actif — donc **jamais plus de 5 onglets affichés** à la fois ;
- l'onglet actif reste le même identifiant (`tab === "entries"` continue de
  fonctionner) : aucun contenu n'est réécrit, seule la navigation change ;
- cliquer un groupe ouvre son **premier onglet** ; le groupe de l'onglet actif
  est mis en évidence (`aria-pressed`), les rangées sont `role="tablist"` avec
  `aria-selected`.

Regroupement retenu :

**Comptabilité** — *Référentiel* (Plan comptable · Journaux · Tiers) ·
*Saisie & contrôle* (Écritures · Lettrage · Clôture) · *États* (Grand livre · Balance).

**Liasse** — *Import & retraitement* (Import universel · Audit & reconstitution ·
Balance 6 colonnes · État fourni) · *Liasse* (Génération · Contrôles de base ·
Cohérence SYSCOHADA) · *Annexes* (TAFIRE · Notes annexes · Plan & écritures).

**Ordre des groupes = ordre du travail** (on importe, on produit, on annexe ;
on règle le référentiel, on saisit, on lit les états), pas l'ordre alphabétique.

## Le garde-fou

Un test lit les écrans de `src/pages` et **compte les onglets de chaque liste**
(`tabs={[…]}` comme `tabs: […]` d'un groupe) : aucune liste ne doit dépasser
**5** entrées, et aucun écran ne doit déclarer plus de **3 groupes**. La densité
redevient un invariant, pas une intention.

## Le livré (à exécuter)

- `src/components/ui.tsx` : `GroupedTabs`.
- `src/pages/Accounting.tsx` : 8 onglets → 3 groupes.
- `src/pages/Liasse.tsx` : 10 onglets → 3 groupes.
- `src/lib/__tests__/densiteEcrans.test.ts` : le garde-fou (~4 tests).
- Doc, journal, `RESTE_A_FAIRE.md`.

## Critères d'acceptation

- aucun écran ne déclare une liste de plus de **5** onglets ;
- Comptabilité : **3** groupes (3/3/2) ; Liasse : **3** groupes (4/3/3) ;
- l'onglet actif par défaut de la Liasse (`edit`) appartient au groupe
  *Liasse*, et l'ancien identifiant continue de piloter le même contenu ;
- cliquer un groupe ouvre son premier onglet (état par identifiant, pas par
  index) ;
- dossier de démonstration inchangé (TVA 2 473 332, IS dû 201 900, actif =
  passif 27 960 921).

## Les mesures

Comptage par lecture des écrans (`src/pages`), sur **dix** écrans qui déclarent
des onglets :

| Écran | Listes (onglets par liste) | Total |
|---|---|---|
| Liasse | 4 / 3 / 3 (**3 groupes**) | 10 |
| Comptabilité | 3 / 3 / 2 (**3 groupes**) | 8 |
| Fiscalité | 5 | 5 |
| Demandes | 5 | 5 |
| Éditions | 4 | 4 |
| Financier | 4 / 5 | 9 |
| Paramètres | 4 | 4 |
| Atelier conformité · Obligations · Portail | 3 | 3 chacun |

- aucune liste ne dépasse **5** entrées, donc **aucun écran n'affiche plus de
  cinq onglets à la fois** : la cible de l'audit est tenue ;
- Liasse : la première rangée ne montre plus que **4** onglets (au lieu de 10) ;
  Comptabilité : **3** (au lieu de 8) ; le groupe actif est surligné et l'onglet
  par défaut de la Liasse (`edit`) tombe dans le groupe *Liasse* ;
- le prix est explicite : un onglet situé dans un autre groupe coûte désormais
  **deux clics** au lieu d'un (groupe, puis onglet) — c'est le sens du
  sous-niveau, et il n'est pas gratuit.

**Le garde-fou a menti une fois.** La première version du test cherchait
`tabs\s*[:=]\s*\[` : elle ne voyait que la forme `tabs: […]` des groupes et
**ignorait** la forme en ligne `tabs={[…]}` — celle de huit écrans sur dix. Le
test passait donc à vide sur tout ce qu'il prétendait surveiller. Le motif
corrigé (`tabs\s*[:=]\s*\{?\s*\[`) voit les **dix** écrans, et un test
supplémentaire **prouve** que le garde-fou lit les listes en ligne (Fiscalité 5,
Demandes 5, Éditions 4) : un contrôle dont on ne vérifie pas la portée est une
décoration.

## Les vérifications

- `npx tsc --noEmit` : **0 erreur**.
- `npx vitest run` : **726/726** (70 fichiers, 5 nouveaux ; les 721 antérieurs
  passent sans retouche).
- `npx vite build` : **12,61 s** (2 487,85 kB, +0,98 kB).
- `npm run check:conflicts` : propre.
- Dossier de démonstration inchangé : TVA 2 473 332, IS dû 201 900, crédit
  318 100, actif = passif 27 960 921 ; aucun contenu d'onglet réécrit (mêmes
  conditions `tab === "…"`).

## Ce qui reste ouvert

- **Le sous-niveau coûte un clic** : c'est le compromis assumé. Une mémoire du
  dernier onglet par groupe, ou des raccourcis directs (⌘K vers « Balance »)
  rendraient le coût nul — non fait ici.
- **L'onglet actif n'est pas dans l'URL** : un rechargement revient au premier
  onglet (comportement inchangé, mais plus visible maintenant qu'un groupe
  entier dépend de cet état). Le lien profond vers « Contrôles de base » reste
  impossible.
- **ARIA incomplet** : la rangée de groupes est `role="tablist"` avec
  `aria-selected` et `aria-controls`, mais la zone pointée n'est pas encore
  `role="tabpanel"` ; le clavier ne parcourt pas les groupes aux flèches.
- **Trois écrans restent sans sous-navigation** : ils sont à 5 onglets, donc à
  la cible, mais un sixième les ferait sortir du garde-fou sans que personne ne
  l'ait décidé — le test le signalera.
