# P197 — Un deuxième écran entier, et la langue qui cesse d'être recopiée

> P196 avait traduit le portail et laissé, dans le fichier, une petite fonction
> locale `texteur(langue)`. Un deuxième écran allait la copier : elle est
> remontée dans `i18n.ts` **avant** que la copie n'existe.

## Le défaut, mesuré

| Mesure | Avant | Après |
|---|---|---|
| caractères accentués hors commentaires dans `Settings.tsx` | **82** | **0** |
| phrases françaises en dur dans l'écran | **95** | **0** |
| clés de catalogue (`parametres.*`, `facturation.*`) | **0** | **95** |
| copies locales de `texteur` | **1** (portail) | **0** |
| offre commerciale écrite dans une constante | **4 plans × (nom + 3 arguments)** | **0** |

L'offre était le morceau le plus visible :

```ts
{ id: "trial", name: "Essai", price: 0, features: ["1 cabinet", "3 utilisateurs", "Tous les modules"] }
```

Un client anglophone lisait « 3 utilisateurs » sous un bouton « Choose ».

## La règle

> **La langue se lit à un seul endroit, sinon elle se recopie.**

- `texteur(langue)` quitte `Portal.tsx` pour `i18n.ts`, à côté de `t()` : un
  écran qui en aurait besoin l'importe, il ne le réinvente pas ;
- la **garde** vérifie qu'aucun fichier de `src/pages` ne redéfinit sa propre
  fonction (`function texteur(`), et que les deux écrans l'importent ;
- l'offre commerciale devient un **catalogue typé** : `PLANS` porte des clés
  (`nom: Cle`, `features: Cle[]`), pas des mots. Un plan ajouté sans traduction
  **ne compile pas** ;
- 95 clés couvrent les deux écrans du fichier — **Paramètres** (profil,
  sécurité, organisation, données), **Facturation** (abonnement, plans,
  factures) —, la politique de tiers du cabinet et le panneau de sécurité ;
- `SecurityPanel` reçoit la langue en propriété : il n'a pas de `useDB()` à lui,
  et un composant qui devine la langue est un composant qui se trompe.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/i18n.ts` | `texteur()` exporté · 95 clés (`parametres.*` 70, `facturation.*` 25) |
| `src/pages/Settings.tsx` | Paramètres, Facturation, politique cabinet, sécurité — reformaté, localisé |
| `src/pages/Portal.tsx` | importe `texteur` au lieu de le définir |
| `src/lib/__tests__/parametresBilingues.test.ts` | 10 tests |
| `src/lib/__tests__/portailBilingue.test.ts` | inchangé, toujours vert (le raccourci a déménagé, pas changé) |

## Gardes (exécutées en échec avant d'être vertes)

| Geste | Résultat |
|---|---|
| remettre `title="Factures"` en dur | **2 rouges** (phrase revenue + clé morte) |
| laisser `facturation.planEssai` = « Essai » en anglais | **1 rouge** |
| recopier `texteur` dans `Portal.tsx` | **1 rouge** |
| retirer `parametres.statut` du catalogue | **ne compile pas** (`TS2345`) |
| restauré | **10/10** |

## Thermomètre (accents hors commentaires)

| Fichier | Reste |
|---|---|
| `Accounting.tsx` | 443 |
| `Liasse.tsx` | 375 |
| `Tax.tsx` | 349 |
| `Financials.tsx` | 206 |
| `Operations.tsx` | 128 |
| `Documents.tsx` | 119 |
| `Landing.tsx` | 115 |
| `Requests.tsx` | 112 |
| `Obligations.tsx` | 97 |
| `components/LiassePrint.tsx` | 93 |
| … 22 autres fichiers | 605 |
| **`Portal.tsx`**, **`Settings.tsx`** | **0** |

Total restant : **2 642** sur 32 fichiers (pages et composants).

## Reste

- 32 fichiers (2 642 accents) : un écran par lot, avec la même garde ;
- les **libellés de données** (`ROLE_LABELS`, plans d'abonnement en base, statuts)
  restent français : c'est un lot de données, pas d'écran ;
- les **messages d'erreur d'`actions.ts`** — lus ici par `r.error` — restent
  français : prochain gros morceau naturel ;
- formats de date et de montant monolingues ; seules fr et en existent.
