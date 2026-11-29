# P60 — Aucun écran n'est muet devant un dossier vide

> Prompt exécuté tel quel. Suite du point 14 de l'audit : le parcours d'amorçage
> (P38) et les écrans vides (P39) existaient, mais **quatre écrans** déclarés au
> catalogue ne les appelaient jamais.

## 1. Le problème

`emptyStates.ts` déclare sept écrans et leurs prérequis :

```ts
export type ScreenId = "ecritures" | "liasse" | "fiscalite" | "etats" | "paie" | "banque" | "note";
```

Seuls **trois** s'en servaient (`ecritures`, `liasse`, `fiscalite`). Les quatre
autres affichaient un vide muet :

| Écran | Ce qu'il disait | Ce qu'il fallait lire |
|---|---|---|
| États financiers | « 0 produit · 0 charge » | il manque d'abord les écritures |
| Paie | « Aucun employé » | rien n'est possible sans entreprise / exercice |
| Banque | « Aucune transaction » | le rapprochement suppose un relevé saisi |
| Notes annexes | « Importez une balance N » | la note se calcule depuis la balance **de l'exercice** |

Un utilisateur qui ouvre la paie d'un dossier non identifié lisait donc un
constat, jamais une marche à suivre — exactement le défaut corrigé ailleurs.

## 2. La décision

Brancher les quatre écrans sur `missingFor`, sans dupliquer la logique :

- **États financiers** : bandeau ambre en tête de page quand le dossier n'a
  aucune écriture, avec la phrase du premier manque et son lien.
- **Paie** et **Banque** : l'état vide existant porte désormais une
  **description** (pourquoi il n'y a rien) et la **suite** (`next` : message,
  lien, bouton) produite par `missingFor`.
- **Notes annexes** : même branchement sur l'état vide « Importez une balance N ».

Quand le dossier est complet, `missingFor` rend `null` : **aucun conseil
parasite** ne s'affiche (règle P39 conservée).

## 3. Ce qui est livré

| Fichier | Contenu |
|---|---|
| `src/pages/Operations.tsx` | `Banque` et `Paie` : descriptions + `next={missingFor("banque"|"paie", …)}` |
| `src/pages/Financials.tsx` | bandeau `états` en tête des comptes annuels |
| `src/pages/Liasse.tsx` | état vide des notes annexes branché sur `note` |
| `src/lib/__tests__/ecransMuets.test.ts` | **7 tests**, dont un garde-fou qui lit les pages |

## 4. Mesures attendues (vérifiées par les tests)

| Mesure | Valeur |
|---|---|
| Écrans du catalogue sans `missingFor` | **0** (garde-fou sur les 23 fichiers de `src/pages`) |
| Dossier de démonstration | **0** étape en attente, `missingFor` **null** pour les 7 écrans |
| États sans écriture | nomme **« les comptes annuels »**, étape **`ecritures`**, lien + libellé non vides |
| Paie / banque sans NIF | étape **`entreprise`**, phrase « Pour la paie, il manque d'abord … », lien en `/app…` |
| Notes annexes | prérequis **entreprise + exercice** seulement (pas les contrôles) |
| Écrans déjà branchés | `ecritures`, `liasse`, `fiscalite` le restent (garde-fou) |

## 5. Vérifications exigées avant PR

`npx tsc --noEmit` 0 · `npx vitest run` **645/645 (62 fichiers)** ·
`npm run build` · `npm run check:conflicts` propre · dossier de démonstration
inchangé (TVA 2 473 332, IS dû 201 900, actif = passif 27 960 921).

## 6. Hors périmètre (assumé)

- Le parcours d'amorçage reste à **six étapes** : ce lot ne crée aucune étape
  nouvelle, il branche les écrans qui l'ignoraient.
- Les écrans « documents », « demandes » et « missions » ne sont pas dans le
  catalogue : ils n'ont pas de prérequis de production comptable et restent hors
  périmètre (décision écrite).
- Pas de mémorisation du bandeau fermé : il disparaît quand le prérequis est
  satisfait, jamais avant.
