# P108 — Un groupe d'onglets se souvient, et se parcourt

## Constat
Le registre (point 13) laissait ce reste, après la P77 : « le **sous-niveau**
coûte toujours un clic ». Il est mesurable dans `GroupedTabs`
(`src/components/ui.tsx`, P68) — les deux écrans à deux niveaux, Comptabilité et
Liasse, s'en servent :

- **un clic de trop** : cliquer l'en-tête d'un groupe saute **toujours** à son
  premier onglet (`onClick={() => onChange(g.tabs[0].id)}`). Depuis
  « Génération », aller aux « Notes annexes » demande donc deux clics
  (Annexes → Notes), et **chaque retour dans le groupe repart de zéro** : on ne
  peut pas revenir à l'onglet où l'on travaillait ;
- **le clavier s'arrête à l'entrée** : la rangée de groupes est un
  `role="tablist"` sans `onKeyDown`, sans `tabIndex` suiveur, sans `id` — alors
  que la rangée d'onglets, elle, a reçu ces règles en P77 (flèches, Début/Fin,
  focus suiveur). Deux niveaux du même composant ne se comportent pas pareil, et
  `audit:aria` ne le voit pas : ce sont des `button`, donc « cliquables au
  clavier ».

## Décisions
1. **Un groupe se souvient de son dernier onglet** : cliquer un groupe ouvre
   l'onglet qu'on y avait laissé (mémoire de session, pas une adresse — elle ne
   s'écrit pas dans l'URL) ; un onglet mémorisé qui n'existe plus retombe sur le
   premier du groupe. On passe de deux clics à un.
2. **Ce que la mémoire ne fait jamais** : elle ne change pas l'onglet actif
   quand celui-ci appartient déjà au groupe (cliquer l'en-tête du groupe où l'on
   est ne déplace rien) ; elle ne touche pas aux autres groupes.
3. **La règle est pure** (`ongletsGroupes.ts`) : `ongletCible` et `memoriser`,
   donc mesurables sans écran, et réutilisables par les deux écrans.
4. **Le sous-niveau se parcourt comme le niveau du dessus** : flèches
   gauche/droite, Début/Fin, un seul groupe dans l'ordre de tabulation
   (`tabIndex` suiveur), focus qui suit — les règles de la P77, appliquées là où
   elles manquaient.
5. **Un lien profond reste un lien profond** : `?onglet=notes` ouvre le groupe
   Annexes avec l'onglet Notes actif ; la mémoire ne l'écrase pas.

## Périmètre
- `src/lib/ongletsGroupes.ts` (nouveau, pur) : `ongletCible`, `memoriser`.
- `src/components/ui.tsx` : `GroupedTabs` (mémoire, clavier, `id`/`tabIndex`).
- `src/lib/__tests__/ongletsGroupes.test.ts`.

Hors périmètre : le contenu des onglets · l'URL (le sous-niveau reste porté par
`?onglet=`, P77, et la mémoire n'est pas une adresse) · les commandes de la
palette, qui pointent déjà chaque sous-onglet (P95).

## Critères d'acceptation
1. Depuis un autre groupe, cliquer « Annexes » ouvre l'onglet mémorisé
   (« Notes annexes ») au lieu du premier — un clic, pas deux.
2. Sans mémoire, ou avec un onglet mémorisé disparu, c'est le premier onglet du
   groupe.
3. Cliquer le groupe où l'on est ne change pas l'onglet actif.
4. La rangée de groupes répond aux flèches, à Début/Fin, et n'a qu'un seul
   arrêt de tabulation.
5. `?onglet=notes` reste honoré au chargement.
6. Cycle complet vert, `audit:aria` 0 anomalie.
