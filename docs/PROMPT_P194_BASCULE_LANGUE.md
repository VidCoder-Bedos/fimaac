# P194 — Une langue se choisit, et un libellé se dit

> Promesse 2 : « le produit n'existe qu'en français ». Reste nommé depuis la P1 :
> « la bascule de langue ».

## Le défaut, mesuré

Le produit n'était pas monolingue par décision, mais **par accident** : tous les
libellés étaient écrits en dur, écran par écran.

| Mesure | Valeur |
|---|---|
| chaînes en dur dans `src/pages/*.tsx` (littéraux commençant par une majuscule) | **≈ 1 324** |
| entrées de navigation portant un libellé en dur | **34** |
| mécanisme de traduction | aucun |
| langue gardée quelque part | nulle part (aucune préférence) |

## La règle

> **Une langue se choisit, et un libellé se dit — jamais depuis une clé.**

- un **catalogue typé** : `FR` est le texte de référence, et `Cle` en découle ;
  le catalogue `EN` est déclaré `Record<Cle, string>`, donc une clé oubliée est
  une **erreur de compilation**, pas une découverte à l'écran ;
- `t(cle, langue)` : le français est le repli (une valeur inconnue retombe sur le
  français, jamais sur une clé technique) ;
- la langue choisie est **gardée dans le dossier** (`preferences.langue`,
  DB_VERSION 10) — un état antérieur reçoit le français, c'est ce qu'il affichait ;
- la navigation porte des **clés**, plus des textes : sections et entrées des trois
  espaces (cabinet, portail, administration), plus les deux libellés du menu
  utilisateur ;
- la bascule est à l'écran (FR/EN dans la barre supérieure, `aria-pressed`).

## Portée, dite sans détour

Ce lot couvre **la navigation et le menu utilisateur** : c'est la surface qui
prouve la mécanique et qui ne peut pas mentir (elle est dans chaque écran). Les
**≈ 1 300 chaînes des écrans restent en français** : elles passent par le même
catalogue quand elles seront migrées, écran par écran. Tant que ce n'est pas fait,
le produit est « navigable en deux langues », pas « traduit » — et la promesse 2
reste ouverte.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/i18n.ts` | `Langue`, `LANGUES`, `NOM_LANGUE`, `CATALOGUE`, `Cle`, `langueDepuis`, `t` |
| `src/lib/types.ts` · `store.ts` · `seed.ts` | `preferences.langue`, DB_VERSION 10, migration, défaut français |
| `src/lib/actions.ts` | `setLangue` (sans trace : préférence d'affichage) |
| `scripts/audit-trace.mjs` | exemption motivée `setLangue` (5 constats) |
| `src/components/AppLayout.tsx` | navigation par clés, titres d'écran, sélecteur FR/EN |
| `src/lib/__tests__/basculeLangue.test.ts` | 11 tests |
| `src/lib/__tests__/traceGeste.test.ts` / `exportsMorts.test.ts` | plafonds tenus (5 constats, 107 exports de test seul) |

## Mesures attendues

| Cas | Attendu |
|---|---|
| parité | mêmes clés fr/en, aucune valeur vide |
| aucune fuite | aucune valeur ne ressemble à `nav.…` / `section.…` |
| `t` | « Tableau de bord » / « Dashboard » / « Sign out » |
| langue inconnue | `langueDepuis("de")` → `fr`, `t(cle, "xx")` → français |
| choix persisté | `preferences.langue` passe à `en`, **0** trace d'audit |
| valeur refusée | `setLangue("klingon")` → `fr`, sans écriture |
| choix identique | aucune écriture (l'état ne bouge pas) |
| navigation | plus aucun `label: "…"` dans `AppLayout.tsx`, 34 clés toutes présentes au catalogue |

## Gardes

- repli de `t` modifié en « toute langue ≠ fr → anglais » → **1 rouge** ;
- une trace d'audit ajoutée à `setLangue` → **1 rouge** ;
- restauré → 11/11.
