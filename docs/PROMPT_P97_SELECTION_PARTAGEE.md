# P97 — La palette agit sur ce que j'ai sélectionné

## Constat
Le registre (point 15) donne l'exemple exact : « agir sur l'écran courant, ex.
**valider l'écriture sélectionnée** ». La P95 a livré les commandes de l'écran ;
la P96 a livré la sélection. Les deux ne se parlent pas : la palette ignore
qu'une sélection existe, et la sélection ne sait pas être commandée au clavier
autrement qu'en cochant les cases une à une puis en cliquant la barre.

Le reste écrit après la P96 le dit sans détour : « ⌘K ne sait pas encore agir
sur elle (il faudrait un état de sélection partagé) ».

## Décisions
1. **Un état de sélection partagé, minuscule** (`selectionPartagee.ts`) : ce que
   l'écran courant a coché, publié par l'écran, lu par la palette via
   `useSyncExternalStore` — le même mécanisme que la base locale, pas un
   deuxième système.
2. **La sélection appartient à un écran** : elle porte le nom de l'écran qui l'a
   publiée, et la palette n'en propose les commandes que **sur cet écran**. On
   ne valide pas des écritures depuis la page Paramètres.
3. **Une seule vérité sur les actions** : valider en lot depuis la palette
   appelle `setEntryStatus`, comme la barre de la P96 ; le résultat est annoncé
   de la même façon (traitées / refusées nommées).
4. **Rien d'invisible ne se traite** : la palette n'agit que sur les
   identifiants que l'écran a publiés (donc affichés), jamais sur un ensemble
   reconstitué de son côté.
5. **Effacer la sélection est une commande**, pas un raccourci caché — et Échap
   reste le chemin muet.

## Périmètre
- `src/lib/selectionPartagee.ts` (nouveau : publier, lire, effacer, s'abonner,
  hook React).
- `src/components/GlobalSearch.tsx` (trois commandes conditionnelles).
- `src/pages/Accounting.tsx` (publie sa sélection, l'efface en quittant).
- `src/lib/__tests__/selectionPartagee.test.ts`.

Hors périmètre : sélection dans les autres tableaux · actions de lot autres que
valider/rejeter/effacer · sélection conservée d'un écran à l'autre.

## Critères d'acceptation
1. Cocher deux écritures puis ⌘K propose « Valider les 2 écritures
   sélectionnées », « Rejeter… » et « Effacer la sélection ».
2. Ces commandes sont absentes quand rien n'est coché, et hors de l'écran
   Comptabilité.
3. Les exécuter vide la sélection et annonce traitées/refusées comme la barre.
4. Quitter l'écran ne laisse pas de sélection fantôme.
5. Cycle complet vert, `audit:aria` 0 anomalie.
