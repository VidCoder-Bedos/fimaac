# P110 — La palette sait demander à l'assistant, et ouvrir les paramètres

## Constat
Le registre (point 15) laissait ce reste après la P102 : « l'**assistant IA** et
les **paramètres** n'ont pas de geste à proposer » depuis la palette ⌘K. Mesuré
dans `commandesEcran.ts` : la table couvre seize écrans, pas un seul ne concerne
`/app/ia` ni `/app/parametres`. Pourtant les deux écrans ont des sous-vues
réelles — six agents et quatre onglets — et l'un d'eux (`Paramètres › Données`)
est précisément là où l'on va quand on cherche une sauvegarde.

Second défaut, plus gênant : l'**agent actif de l'assistant n'est pas dans
l'URL** (`useState("assistant")`). On ne peut donc pas envoyer à un collègue
« l'agent fiscal », ni y revenir par un lien — alors que tous les autres
sous-niveaux du produit sont des adresses depuis la P77 et la P104.

## Décisions
1. **L'agent est un onglet comme un autre** : `?onglet=tax` ouvre l'agent
   fiscal, validé contre la liste réelle (`useOngletUrl`), défaut non écrit —
   exactement la règle de la P77. Six identifiants, six adresses.
2. **Un geste pour poser la question** : `?demander=1` place le curseur dans le
   champ de saisie (intention consommée une fois, P102) — le geste utile de cet
   écran est d'écrire, pas d'arriver.
3. **Paramètres : quatre adresses** : `?onglet=profile|security|org|data`, déjà
   honorées par l'écran ; la palette les propose nommément (« Sauvegarde des
   données » plutôt que « Paramètres »).
4. **La garde de la palette s'étend sans se relâcher** : elle résout désormais
   les identifiants réellement passés au hook d'URL (`useOngletUrl([…])` ou
   `useOngletUrl(CONSTANTE, …)`) en plus des `id: "…"` des `Tabs`. Un onglet
   inventé reste refusé, et les six agents doivent correspondre à `AGENTS`
   (garde de dérive).

## Périmètre
- `src/pages/AIAssistant.tsx` : agent lu dans `?onglet=`, intention
  `?demander=1` (focus du champ).
- `src/lib/commandesEcran.ts` : deux écrans de plus (6 agents + « Poser une
  question », 4 onglets de paramètres) — 42 commandes deviennent 53.
- `src/lib/__tests__/paletteContexte.test.ts` : destinations ajoutées, garde
  étendue (résolution des listes), cas fabriqué (un agent inventé est refusé),
  garde de dérive `AGENTS` ↔ liste d'URL.

Hors périmètre : les paramètres côté portail client (`/portail/parametres`) —
la palette n'y est pas montée · les autres écrans d'administration (rôle
plateforme).

## Critères d'acceptation
1. `?onglet=reporting` ouvre l'agent « AI Reporting » ; `?onglet=inexistant`
   retombe sur l'assistant par défaut, sans écrire le paramètre.
2. `?demander=1` place le focus dans le champ puis retire le paramètre.
3. La palette, depuis l'assistant, propose ses six agents ; depuis les
   paramètres, ses quatre onglets.
4. La garde refuse un onglet inventé (cas fabriqué) et vérifie que les six
   identifiants d'URL sont ceux de `AGENTS`.
5. Cycle complet vert, `audit:aria` 0 anomalie.
