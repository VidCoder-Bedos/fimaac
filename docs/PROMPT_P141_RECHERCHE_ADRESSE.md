# P141 — La recherche aussi a une adresse

> Dernier reste du point 13 : « la recherche `q` reste une frappe ». Les onglets
> (P77, P82, P92), le dossier de pièces (P103), le statut et la catégorie
> (P104/P120), la classe de la balance (P123) vivaient dans l'URL. Les deux
> recherches de Comptabilité, non.

## Le défaut, mesuré

`ChartView` et `TiersView` tenaient leur recherche dans un `useState("")` :

- recharger la page **perdait** la recherche (« je regardais les comptes 401 ») ;
- « regarde les fiches clients qui commencent par CLI » **ne se partageait pas** :
  il n'y avait aucune adresse à envoyer ;
- et la recherche n'était pas bornée : coller 5 000 caractères dans le champ
  produisait une adresse (ou un état) que rien ne limitait.

## La règle

> **Un texte libre ne se valide pas : il se borne.** Trois bornes, écrites une
> fois : espaces de bord retirés, longueur limitée (`TEXTE_MAX = 80`), vide =
> paramètre **retiré** (une URL propre reste propre). Et les autres paramètres —
> l'onglet, la classe, le compte — sont conservés.

La frappe écrit en `replace` : une entrée d'historique **par frappe** serait un
piège (le Retour devrait reculer lettre par lettre). L'adresse fait foi (règle
P112) : un lien `?q=` ouvert pendant qu'un autre texte est affiché remplace le
champ.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/filtresUrl.ts` | `TEXTE_MAX`, `lireTexte`, `ecrireTexte` (purs) |
| `src/lib/useOngletUrl.ts` | `useRechercheUrl(cle = "q", max = TEXTE_MAX)` |
| `src/pages/Accounting.tsx` | plan des tiers et plan comptable : `useRechercheUrl("q")`, `maxLength={TEXTE_MAX}` ; plus aucun `useState("")` de recherche |
| `src/lib/__tests__/rechercheUrl.test.ts` | 13 tests |

## Mesures

| Cas | Attendu |
|---|---|
| `?q=` absent, vide, ou `%20%20` | `""` (pas de recherche) |
| `?q=%20ciment%20portland%20` | `"ciment portland"` |
| `?q=` + 120 caractères | 80 caractères, sans espaces de bord |
| écrire `"ciment"` dans `?onglet=tiers` | `?onglet=tiers&q=ciment` |
| écrire `"  ciment  "` | `?onglet=tiers&q=ciment` (espaces perdus) |
| écrire `""` dans `?onglet=tiers&q=ciment` | `?onglet=tiers` |
| écrire `"   "` dans `?q=ciment` | `""` (URL propre) |
| `"R&D = 50 %"` | `?…&q=R%26D+%3D+50+%25`, relu **identique** |
| clé libre `ville`, `"Lomé"` | `?q=x&ville=Lom%C3%A9`, relu `Lomé` |

Et deux gardes de source : `useRechercheUrl("q")` **deux** fois, `maxLength`
**deux** fois, aucun `useState("")` de recherche restant ; la frappe écrit bien
en `replace`.

## Gardes exécutées en échec

| Injection | Résultat |
|---|---|
| écrans revenus à `useState("")` et `maxLength` retiré | **2 rouges** (gardes de source) |
| bornes retirées de `lireTexte`/`ecrireTexte` (ni troncature, ni retrait du vide) | **4 rouges** |
| restauration | **13/13** |

## Vérifications

`tsc --noEmit` 0 erreur · `vitest` **1472/1472** (136 fichiers) · build 12,29 s /
2 594,60 kB · `check:conflicts` propre · `audit:dead` **941 exports, 0 mort,
0 interne, 104 de test seul** · `audit:aria` **0** (242 contrôles, 298 boutons).

## Reste

- les autres écrans gardent leurs recherches locales (Journal, Documents,
  Obligations n'en ont pas toutes) : la règle existe, elle n'est pas encore
  appliquée partout ;
- `TEXTE_MAX` est une constante, pas un réglage par dossier ;
- la recherche n'est pas **normalisée** (accents, casse) côté adresse : elle est
  stockée telle qu'on l'a tapée, et c'est l'écran qui compare comme il l'entend.
