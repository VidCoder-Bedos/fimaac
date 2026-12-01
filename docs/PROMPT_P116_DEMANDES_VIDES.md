# P116 — Un écran vide dit d'où vient ce qu'il attend

## Le défaut, mesuré

Premier lot de l'item 14 du registre (« écrans vides encore muets »). L'écran
Demandes porte cinq listes ; quatre s'affichaient vides avec **un titre et rien
d'autre** :

```
docs      → <EmptyState  title="Aucune demande documentaire" />
templates → <EmptyState  title="Aucun modèle" />
tax       → <EmptyState  title="Aucun paiement demandé" />
client    → <EmptyState  title="Aucune demande client" />
écran     → <EmptyState  title="Sélectionnez une entreprise" />
```

Un écran vide n'est pas un constat, c'est une **question** : d'où vient cette
liste ? qui la remplit ? que puis-je faire d'ici ? Ces cinq phrases n'y
répondaient pas. Lepire cas était « Aucune demande client » : la liste vient du
**portail**, donc l'utilisateur qui la voit vide n'a littéralement rien à faire —
et rien ne le lui disait.

Deux vides réels sur la démonstration (mesurés) :

```
SARL Technologie Lomé    : docs 3 · modèles 49 · fiscaux 2 · clients 0
Distribution Golfe SARL  : docs 1 · modèles 19 · fiscaux 0 · clients 2
```

## Les décisions

1. **Trois questions, une phrase chacune** (`raisonVideDemandes`) : ce qu'est la
   liste, d'où elle vient, quel geste la remplit. Repris de la P109 (« un verdict
   sans geste ne sert qu'à constater ») et de la P111 (« un filtre ne félicite
   pas »).
2. **Le geste est un bouton, pas un conseil.** Trois onglets ont leur modale :
   « Demander une pièce », « Créer un modèle », « Demander un paiement ». Le
   bouton du vide ouvre **la même** modale que celui de l'en-tête — aucun second
   chemin à maintenir.
3. **Là où il n'y a pas de geste, on le dit.** Les demandes clients naissent dans
   le portail : le vide affirme « le cabinet les reçoit ici, il ne les crée pas »
   et **n'affiche pas de bouton** (un bouton qui ne remplit rien est un mensonge).
4. **Ce qui ne comptabilise rien est dit.** Marquer un paiement fiscal « payé »
   constate le règlement, ça ne passe aucune écriture ; exécuter un modèle produit
   un **brouillon**, jamais une validation. Ces deux phrases évitent la confusion
   la plus coûteuse de l'écran.
5. **L'écran sans dossier dit où choisir** (`raisonSansDossier`) : « Aucune
   entreprise sélectionnée » + « Choisissez un dossier dans l'en-tête… », au lieu
   de l'injonction sèche « Sélectionnez une entreprise ».

## Le périmètre

| Fichier | Geste |
|---|---|
| `src/lib/videDemandes.ts` | **nouveau**, pur : `raisonVideDemandes(onglet)`, `raisonSansDossier()` |
| `src/pages/Requests.tsx` | cinq états vides pilotés par la raison, trois boutons de geste |
| `src/lib/__tests__/videDemandes.test.ts` | **nouveau**, 16 tests |

## Les critères d'acceptation

- [x] Les quatre titres sont distincts et chaque description fait plus de 80
      caractères (plus de titre muet).
- [x] Aucune description ne félicite (`à jour`, 🎉, « Tout est ») : un vide n'est
      pas une réussite.
- [x] `geste` = « Demander une pièce » / « Créer un modèle » / « Demander un
      paiement », et **`null`** pour les demandes clients.
- [x] Le vide des demandes clients nomme le portail et le fait que le cabinet ne
      les crée pas ; le vide des modèles nomme le brouillon ; celui des paiements
      nomme l'absence d'écriture.
- [x] Sur la démo : société 1 → `clients = 0` (vide nommé), société 2 →
      `fiscaux = 0` mais `docs > 0`, et la société 1 a bien 49 modèles.
- [x] L'écran passe par les fonctions : 4 × `raisonVideDemandes("…")`, 5 ×
      `description={vide.description}` (4 de ce lot + la bibliothèque de P105),
      3 × `action={vide.geste ?`, et plus aucun titre fixe.
- [x] `raisonSansDossier()` remplace la phrase sèche de l'écran sans dossier.
- [x] Garde vérifiée **en échec** : titre fixe rétabli et `description` retirée d'un
      vide → 1 test tombe ; restauré → 16/16.
- [x] `RaisonVideDemandes` et `OngletDemandes` sont **internes** (le test n'importe
      que les fonctions) : le compte des exports de test seul reste à **105**, sans
      relever le plafond.
- [x] Cycle complet vert : `tsc` 0, `vitest` **1160/1160** (113 fichiers), build
      15,98 s / 2 560,70 kB, `check:conflicts` propre, `audit:dead` **0 mort,
      0 interne** (880 exports, 105 de test seul), `audit:aria` **0** (279 boutons).

## Ce que ce lot ne fait pas

- Les autres écrans de l'item 14 restent muets : `Documents` (2 vides),
  `Portal` (8), `Companies` (3), `Missions` (2), `AdminPages` (2), `AIAssistant`
  (1), `StatementsWorkshop` (1), `ConformityWorkshop` (2). Chacun aura son lot —
  `Portal` est le plus gros et mérite le sien.
- Aucun test de rendu React (pas de jsdom) : la règle est une fonction pure, les
  branchements sont gardés par lecture du source.
