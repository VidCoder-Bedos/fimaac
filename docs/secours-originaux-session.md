# Secours temporaire des originaux locaux

Cette fonction ne remplace pas le stockage durable prévu pour Supabase. Dans le prototype local, les originaux sont conservés seulement en mémoire : un rechargement peut les rendre irrécupérables depuis FIMAAC. Le JSON de sauvegarde n'inclut pas ces fichiers.

Dans Documents, pour le dossier courant, « Exporter les originaux disponibles » crée à la demande une archive ZIP locale contenant uniquement les fichiers encore disponibles dans la session. Aucun fichier n'est envoyé par cette fonction. `inventaire.json` associe chaque identifiant et nom déclaré à un chemin numéroté, la taille effectivement lue et une empreinte SHA-256 ; les pièces absentes y sont signalées. Les noms d'origine ne sont pas utilisés comme chemins ZIP. Le nom et la taille déclarés proviennent des métadonnées locales et ne sont pas des preuves de contenu. Après extraction, se référer à l'inventaire pour retrouver le nom d'origine : les fichiers numérotés n'ont pas d'extension.

L'archive n'est **ni chiffrée ni automatiquement restaurable**. Protéger son accès, conserver également le JSON, et vérifier l'ouverture et les empreintes sur une copie avant toute manipulation. Un fichier signalé absent doit être retrouvé auprès de sa source ; une archive produite n'est pas forcément complète. La taille totale des originaux disponibles est limitée à 100 Mio et l'inventaire à 1 000 documents ; au-delà, l'export est refusé plutôt que tronqué. Une erreur de lecture ou de calcul empêche la création de l'archive. Le téléchargement peut lui-même être annulé ou échouer côté navigateur : le message affiché ne prouve pas qu'une copie a été conservée durablement.

Le contrôle du dossier et du rôle dans ce prototype est côté navigateur ; il ne constitue pas une sécurité serveur. Les tests utilisent des fichiers synthétiques et couvrent les octets, l'inventaire, les limites, les fichiers manquants, les chemins et le comportement après rechargement. Aucun import automatique ou transfert Supabase n'a lieu.

## Vérifier une archive de secours hors ligne

Sur une machine de confiance disposant de Node.js, depuis ce dépôt, exécuter :

```sh
node scripts/verifier-secours.mjs /chemin/vers/archive.zip
```

L'outil lit une copie de l'archive sans réseau, sans extraction et sans modification. Il vérifie la structure ZIP non compressée émise par FIMAAC, les CRC, les tailles, les empreintes SHA-256 de l'inventaire et l'absence de fichiers supplémentaires. Il affiche uniquement les nombres de fichiers inclus et absents et la taille totale. Code de sortie : `0` si le contrôle réussit sans absent, `3` si le contrôle réussit mais des originaux sont absents, `1` si le contrôle échoue, `2` si la commande est incorrecte. Conserver l'archive sur un support protégé ; utiliser une copie stable qui n'est pas modifiée pendant le contrôle.

Ce contrôle détecte des erreurs mais **n'authentifie pas** l'archive : une personne capable de modifier à la fois fichiers et inventaire peut recalculer les empreintes. Il ne vérifie pas que l'inventaire contient tous les documents attendus, ne teste pas l'ouverture métier des pièces et ne restaure rien. Il n'accepte pas les ZIP compressés, chiffrés, modifiés ou d'autres formats. Une sauvegarde JSON distincte et les pièces absentes restent nécessaires. Pour la future solution cloud, une sauvegarde des objets indépendante de la base et un exercice de restauration complet restent à mettre en place.

Lorsque cette page contient au moins un original en mémoire, FIMAAC demande au navigateur d'avertir avant un rechargement ou une fermeture. L'export ZIP ne désactive pas cette demande : le téléchargement peut avoir échoué ou l'archive être incomplète. Le navigateur choisit le message et peut ne pas afficher de dialogue (notamment sur mobile, après plantage ou sans interaction préalable) ; ce mécanisme ne sauvegarde aucun octet et ne protège ni des pannes ni de l'arrêt forcé. Après rechargement, les originaux de la session précédente ne sont plus dans le registre et l'avertissement ne peut plus les récupérer.

## Réassocier manuellement des originaux dans une nouvelle session

Dans le même dossier local, un utilisateur autorisé à lire et téléverser des documents peut choisir une archive ZIP de secours **de confiance**. L'application vérifie localement son format STORE, CRC, empreintes SHA-256, périmètre, identifiants, noms et tailles des documents existants, puis présente un décompte avant confirmation explicite. Elle refuse l'ensemble si un fichier à réassocier est déjà en mémoire ou si les métadonnées ne correspondent plus ; aucun fichier existant n'est remplacé. Les documents signalés absents dans l'archive ne sont pas récupérés. Les octets sont seulement réassociés en mémoire : ils disparaîtront au prochain rechargement et ne sont ni téléversés dans le cloud ni écrits dans le stockage durable du navigateur.

Les limites de l'export restent applicables : 100 Mio d'originaux, 1 000 documents, archive d'au plus 110 Mio et inventaire d'au plus 2 Mio. Le format doit être celui de l'export FIMAAC, sans compression ni fichiers supplémentaires. Les empreintes et CRC détectent certaines corruptions mais **ne prouvent pas la provenance** : une archive malveillante peut contenir des octets et des empreintes modifiés ensemble. Ne choisir qu'une archive dont la provenance et la conservation sont fiables. L'archive ne restaure pas les métadonnées, les écritures ou d'autres dossiers : le JSON local doit avoir été conservé séparément. Les contrôles de permissions demeurent ceux du prototype local, pas une sécurité serveur.
