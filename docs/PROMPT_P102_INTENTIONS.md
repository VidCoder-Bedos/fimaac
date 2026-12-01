# P102 — La palette part aussi des écrans sans onglets

> Prompt archivé après coup : le lot a été exécuté et mergé (PR #117) sans que ce
> fichier soit écrit. Le contenu ci-dessous est celui qui a conduit le lot —
> constat mesuré sur l'arbre, décisions, périmètre, critères — reconstitué depuis
> `docs/JOURNAL_CORRECTIONS.md` (section P102).

## Constat
La P95 a donné à la palette les gestes de l'écran courant, mais **seulement des
écrans à onglets** : neuf routes, toutes adossées à un `?onglet=` déclaré.

Ailleurs — Documents, Banque, Immobilisations, Stocks, Paie, Entreprises — ⌘K ne
proposait que d'aller à la page. Ce sont pourtant précisément les écrans où le
geste utile est un bouton en haut à droite : téléverser une pièce, saisir une
transaction, créer une immobilisation ou un article, régler les taux de paie,
créer une entreprise. Deux gestes de plus pour l'utilisateur, alors que la
palette en promet un.

## Décisions
1. **Une intention plutôt qu'un onglet** : là où l'écran n'a pas d'onglet, la
   commande porte un paramètre que l'écran consomme une fois
   (`?televerser=1` → `useIntention("televerser", …)`), mécanisme livré en P95 :
   l'action se joue à l'arrivée, le paramètre disparaît, recharger ne rejoue rien.
2. **La garde accepte les deux formes** : un lien profond est honoré **soit** par
   un onglet déclaré dans la source de l'écran, **soit** par une intention
   réellement consommée (`useIntention("…")`). Une intention inventée
   (`?imprimer=1`) fait échouer la suite — vérifié en échec.
3. **Une sous-route hérite des gestes de son écran** : depuis une fiche
   entreprise, « Nouvelle entreprise » reste proposé et ramène à la liste.
4. **Rien pour les écrans sans geste** : `/app` et `/portail` ne déclarent aucune
   commande contextuelle, et ne doivent pas en inventer.

## Périmètre
- `src/lib/commandesEcran.ts` — 6 écrans, 9 commandes de plus (42 au total).
- `src/pages/Documents.tsx` (`televerser`, `a_classer`) ·
  `src/pages/Operations.tsx` (`saisir`, `regles`, `nouvelle`, `nouveau`, `taux`) ·
  `src/pages/Companies.tsx` (`nouvelle`).
- `src/lib/__tests__/paletteContexte.test.ts` — garde étendue, cas fabriqué.

Hors périmètre : l'assistant IA et les paramètres n'ont pas de geste à proposer ·
les commandes d'écran restent sans paramètre métier (« valider la pièce
2026-0007 » n'existe pas).

## Critères d'acceptation
1. Sur les six écrans, ⌘K propose leur(s) geste(s) en tête (« Depuis cet écran »).
2. Chaque lien ouvre réellement le geste : téléversement, saisie de transaction,
   règles, nouvelle immobilisation, nouvel article, taux de paie, nouvelle
   entreprise, vue « À classer ».
3. Le paramètre est consommé : recharger la page ne rejoue pas le geste.
4. Une intention non consommée par l'écran visé fait échouer la garde (cas
   fabriqué `?imprimer=1`).
5. Cycle complet vert, `audit:aria` 0 anomalie.

## Résultat (mesuré)
42 liens profonds, tous honorés · `vitest` **983/983** · build 12,13 s /
2 539,95 kB · `audit:dead` 0 mort / 0 interne · `audit:aria` 0 anomalie.
