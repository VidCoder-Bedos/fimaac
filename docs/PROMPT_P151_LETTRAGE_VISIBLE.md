# P151 — La lettre se voit dans le grand livre, et l'export la porte

> Suite directe de la P150 : le lettrage partiel existe (`letteredAmount`), mais
> le grand livre ne montrait rien. Une ligne soldée et une ligne réglée à 60 %
> s'y lisaient exactement pareil.

## Le défaut, mesuré

| Constat (avant ce lot) | Conséquence |
|---|---|
| `MouvementGrandLivre` ne portait pas `letter` | le grand livre ne savait pas dire qu'une ligne était lettrée |
| la colonne « Lettrage » n'existait pas à l'écran | pour savoir si un mouvement était réglé, il fallait ouvrir le lettrage et chercher |
| `csvGrandLivre` exportait 7 colonnes, aucune sur le lettrage | le fichier du grand livre ne permettait pas de reconstituer ce qui restait dû |
| une ligne lettrée à 60 % était indiscernable d'une ligne soldée | la P150 avait rendu le fait explicite **en base**, pas sous les yeux |

## La règle

> **Un mouvement dit s'il est lettré, et de combien.**

- `lettre` : le code, ou `null` ;
- `lettrePartielle` : le montant réglé **quand il est strictement inférieur** à la
  ligne (un `letteredAmount` égal à la ligne n'est pas un partiel — garde
  dédiée) ;
- à l'écran : badge **vert** pour un lettrage entier, badge **ambre** + « 60 000 /
  100 000 » pour un partiel ;
- à l'export : `""`, `A`, ou `A (60000/100000)` — un export qui n'écrirait que
  `A` ferait passer 60 % pour 100 %.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/grandLivreOrdre.ts` | `MouvementGrandLivre.lettre` / `.lettrePartielle` ; `csvGrandLivre` passe à **8 colonnes**, « Lettrage » entre « Crédit » et « Solde » ; `lettreEnClair` (interne) |
| `src/pages/Accounting.tsx` | colonne « Lettrage » dans `LedgerView`, badge vert/ambre, part en clair, totaux qui disent « N lettrée(s) », `colSpan` ajusté |
| `src/lib/__tests__/lettrageGrandLivre.test.ts` (nouveau) | 13 tests |
| gardes P129 / P146 | **réécrites** : 7 → 8 colonnes (et la sélection reste à 5) |

## Mesures

- lettrée en entier → `{ lettre: "A", lettrePartielle: null }` ; partielle →
  `{ lettre: "B", lettrePartielle: 60 000 }` ; non lettrée → `{ null, null }` ;
  `letteredAmount` **égal** à la ligne → `lettrePartielle: null` ;
- ordre et solde courant intacts : `["l1","l2","l3","l4"]`, soldes
  `[100 000, 200 000, 160 000, 210 000]` (P128 tenue) ;
- CSV : en-tête à 8 colonnes, colonne 5 = `"A"` / `"B (60000/100000)"` / `""`,
  colonnes 6-7 = solde et sens inchangés (une seule virgule de décalage possible,
  et elle est testée) ;
- écran : ordre des en-têtes vérifié (`Date, N°, Libellé, Débit, Crédit,
  Lettrage, Solde`), teintes distinctes, total qui compte les lettrées ;
- démonstration : **aucune** ligne lettrée dans le dossier d'exemple — fait figé
  par un test (voir le reste).

## Défauts trouvés en écrivant le lot

1. **`text-slate-300` (1,48:1)** pour le tiret des lignes non lettrées : la garde
   de contraste du dépôt l'a refusé → `slate-500`.
2. **`lettreEnClair` exporté pour rien** (106 > 105 d'exports de test seul) →
   passé **interne**, testé à travers le CSV.
3. La démo **n'a aucun lettrage** : la colonne y restera vide — constat figé par
   un test plutôt qu'une impression.

## Gardes exécutées en échec

| Injection | Résultat |
|---|---|
| l'export n'écrit que le code (partielle = soldée) + un lettrage complet déclaré partiel + badge unique à l'écran | **5 rouges** |
| restauration | **13/13** |

## Vérifications

`tsc --noEmit` 0 erreur · `vitest` **1610/1610** (146 fichiers) · build 11,88 s /
2 612,71 kB (gzip 741,72) · `check:conflicts` propre · `audit:dead` **965 exports,
820 vivants, 105 de test seul, 0 interne, 0 mort** · `audit:aria` **0** (250
contrôles, 304 boutons) · `audit:tables` **0 anomalie** · contraste **0 anomalie**.

## Reste

- le **FEC** écrit toujours un `EcritureLet` par ligne sans porter la part
  lettrée (le format n'a pas de colonne pour ça — à traiter comme une limite du
  format, pas comme un oubli) ;
- le **dossier démo n'a aucun lettrage** : la colonne, les badges et l'export du
  grand livre y restent vides ;
- l'export de **sélection** du grand livre reste à 5 colonnes (ni solde ni
  lettrage) — décision de la P146, non rouverte ici ;
- la lettre ne se filtre pas : ni `?lettre=`, ni « ne montrer que les lignes non
  lettrées ».
