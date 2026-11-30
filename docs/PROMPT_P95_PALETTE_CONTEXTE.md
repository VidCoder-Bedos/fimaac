# P95 — La palette part de l'écran où je suis

## Constat
Le registre (point 15) promet, depuis la P19 : « **commandes contextuelles** (agir
sur l'écran courant, ex. valider l'écriture sélectionnée) et **historique des
dernières commandes** ». Livré à l'époque : la recherche, la navigation, quatre
actions transverses — rien de contextuel, aucun historique.

Mesure : `STATIC_COMMANDS` = **18** commandes, **toutes** indépendantes de
l'écran. Depuis Comptabilité, ⌘K puis « balance » propose d'aller *à la page*
Comptabilité — pas d'ouvrir l'onglet Balance où l'on veut aller. Depuis la
Liasse, il faut ⌘K → taper « liasse » → Entrée → cliquer l'onglet : quatre gestes
pour un onglet que la palette ne connaît pas. Et rien ne retient que ce même
utilisateur a lancé les contrôles trois fois dans l'heure : la palette est
toujours neuve, donc toujours à re-classer.

## Décisions
1. **Une section « Depuis cet écran »** en tête de palette : les onglets et les
   gestes de l'écran courant, en **liens profonds réels** (`?onglet=`, déjà
   honoré par neuf écrans depuis P92) — jamais une action inventée.
2. **Une section « Récents »** : les **5** dernières commandes exécutées, dans
   l'ordre d'usage, relançables en un Entrée. Stockage local, tolérant à un
   JSON corrompu ou à une commande disparue.
3. **Un lien profond ne s'invente pas** : chaque commande contextuelle déclare
   le fichier qui l'honore, et le test lit ce fichier pour vérifier que
   l'onglet visé y est bien déclaré. Un identifiant d'onglet fautif fait
   échouer la suite (cas fabriqué vérifié).
4. **« Saisir une écriture » agit vraiment** : `?onglet=entries&nouvelle=1`
   ouvre l'éditeur de saisie ; le paramètre est consommé (pas de réouverture
   au rechargement suivant).

## Périmètre
- `src/lib/commandesEcran.ts` (nouveau) · `src/lib/paletteHistorique.ts` (nouveau)
- `src/lib/commands.ts` (deux groupes de plus)
- `src/components/GlobalSearch.tsx` (écran courant, récents, mémorisation)
- `src/pages/Accounting.tsx` (`?nouvelle=1`)
- `src/lib/__tests__/paletteContexte.test.ts`

Hors périmètre : valider une écriture sélectionnée depuis la palette (aucune
sélection persistante à ce jour — cela suppose une P dédiée à la sélection de
ligne) ; commandes paramétrées par la sélection ; récents synchronisés côté
serveur.

## Critères d'acceptation
1. Sur chacun des neuf écrans à onglets, ⌘K propose ses onglets dans « Depuis
   cet écran », et chaque lien ouvre bien cet onglet.
2. `?nouvelle=1` ouvre l'éditeur d'écriture et le paramètre disparaît de l'URL.
3. « Récents » affiche au plus 5 commandes, sans doublon, la plus récente en
   tête, et survit à un rechargement.
4. Un identifiant d'onglet inexistant dans la table fait échouer le test
   (vérifié en échec, pas seulement en succès).
5. Le cycle complet reste vert et `audit:aria` reste à 0 anomalie.
