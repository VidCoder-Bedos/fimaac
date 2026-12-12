# Bascule Supabase : ordre d'exécution et décisions

Ce document regroupe les travaux restants ; **ce n'est pas une autorisation d'ouverture**. Continuer à utiliser le fonctionnement local tant que les conditions ci-dessous ne sont pas satisfaites et approuvées. Ne pas importer de données sensibles, activer de droits clients, synchroniser l'historique des migrations ou exposer les services préparatoires sur la seule base des tests synthétiques.

## État de départ relevé pendant la session

- Le projet d'essai Supabase est actif ; les services Auth, base, REST et Storage signalent un état sain. Cela ne teste pas les parcours utilisateurs.
- Les comptes Auth, organisations, entreprises, brouillons et objets du bucket d'originaux comptés étaient à zéro ; aucune politique `storage.objects` n'était présente. Ces nombres ne constituent pas un inventaire complet du projet et peuvent changer.
- L'inscription est désactivée ; l'URL Auth pointe vers `http://localhost:3000`, la liste des redirections est vide et aucun SMTP personnalisé n'est configuré. Le minimum de mot de passe relevé est de six caractères et le contrôle de mots de passe compromis est désactivé. Le TOTP et la rotation des refresh tokens sont activés. Ces réglages ne suffisent pas pour une ouverture.
- L'historique contient 31 migrations. Neuf migrations comptables locales sont absentes et antérieures à des migrations déjà enregistrées ; 14 textes diffèrent brut à brut. Une comparaison lexicale fournit un indice, **pas** une preuve d'équivalence. Le rattrapage testé et restauré en CI utilise uniquement des données et bases synthétiques.
- Aucun essai HTTP anonyme ni essai Storage de diagnostic n'a été exécuté sur le service réel depuis cet environnement. Aucun exercice de restauration du projet géré et des octets Storage n'a été validé. Les résultats doivent être relevés à nouveau avant toute décision.

Détails et commandes : [`backend/supabase/README.md`](../backend/supabase/README.md) et [`plan-restauration-cloud.md`](plan-restauration-cloud.md).

## Décisions à prendre ensemble

1. **Adresse stable** : choisir et contrôler l'origine HTTPS exacte de l'application, distincte d'une URL de prévisualisation temporaire. Définir les redirections Auth exactes ; aucune URL générique ou avec joker par défaut.
2. **Courriel et accès** : choisir un fournisseur SMTP, l'adresse d'expédition et la procédure de gestion des secrets hors chat ; définir inscription ou invitation, récupération et processus de perte du second facteur. Fixer une politique de mots de passe adaptée et les limites anti-abus. Vérifier les capacités et coûts de l'offre retenue.
3. **Environnements et responsables** : désigner un projet de test sans données réelles, un responsable de sécurité et un responsable de sauvegarde/reprise. L'essai Storage crée puis supprime des ressources synthétiques avec une clé privilégiée : il demande une autorisation distincte et un environnement de confiance. Aucun secret ne doit être fourni dans la conversation.
4. **Sauvegarde et reprise** : décider où sont conservées les sauvegardes chiffrées, qui peut restaurer, la durée de conservation, le délai de reprise et la perte de données acceptables. Vérifier l'offre Supabase, les sauvegardes de base, les octets Storage et les éléments de configuration/Auth couverts ou non.

## Ordre de validation proposé

Chaque étape est un feu rouge tant que son résultat est absent, incomplet ou incertain. L'approbation de l'une ne vaut pas approbation des suivantes.

1. **Figer le périmètre et garder le cloud fermé.** Relever à nouveau le projet, les droits, les comptes, les données, la configuration Auth et l'historique ; conserver les exports potentiellement sensibles dans un emplacement privé. Rejouer les diagnostics en lecture seule et expliquer tout écart.
2. **Configurer Auth sur le projet de test**, après décision explicite sur l'origine et le courrier. Maintenir l'inscription désactivée tant que son ouverture n'est pas autorisée. Tester création/invitation autorisée, confirmation e-mail, connexion, mot de passe refusé, facteur TOTP, invalidation de session, récupération et redirections avec des comptes fictifs. Vérifier les limites et la procédure de récupération de facteur perdu. Ne consigner ni jetons, ni mots de passe, ni codes.
3. **Tester les frontières HTTP** depuis un environnement de confiance ayant un accès HTTPS direct au projet. Le diagnostic anonyme préparé dans le dépôt est une première vérification limitée, sur autorisation explicite, avec la seule clé publiable. Un succès ne démontre ni MFA, ni isolation des utilisateurs, ni sécurité des écritures ; tester séparément des acteurs fictifs de deux organisations et les refus de lecture/écriture/RPC. Les scripts et tests simulés dans ce dépôt ne remplacent pas ces essais réels.
4. **Tester Storage avec données synthétiques**, seulement sur un projet explicitement autorisé et sans données réelles. Vérifier la lecture de la version exacte, ETag, remplacement, annulation, refus, droits et nettoyage. Une réponse incertaine peut laisser des ressources, y compris après une suppression apparemment réussie : les identifier et les examiner manuellement. Ne jamais donner de clé privilégiée dans le chat ou les journaux. Un résultat positif du script n'autorise pas à lui seul le déploiement du lecteur.
5. **Sauvegarder puis restaurer réellement dans un environnement séparé** : base, configuration nécessaire et octets Storage synthétiques, avec inventaire de référence protégé et contrôle des empreintes. Tester isolation, MFA et lecture des originaux restaurés, mesurer durée et perte, consigner les écarts sans données sensibles. Un `pg_dump`, une copie locale ou l'exercice CI seuls ne prouvent pas la reprise du service géré.
6. **Préparer le rattrapage des neuf migrations** : réexporter l'historique, examiner les divergences, comparer le schéma et les droits courants, vérifier les dépendances et répéter sur une copie appropriée. Prévoir une sauvegarde réelle vérifiée avant toute application. L'ordre et l'opération sur le projet réel doivent recevoir une autorisation distincte ; ne pas modifier l'historique pour dissimuler des différences.
7. **Revue finale et décision de bascule** : examen indépendant des droits et politiques, des interfaces, de la sécurité des fichiers, du plan d'exploitation, de l'import et du retour arrière. Tester la reprise en cas de panne et clarifier que le retour arrière ne doit ni écraser ni supprimer les données locales. N'ouvrir que le périmètre explicitement autorisé après accord des responsables.

## Preuves minimales à conserver hors dépôt

Pour chaque étape : date, environnement, version de l'application et du service si connue, personne responsable, contrôles exécutés, résultat, limites, anomalies et décision. Protéger les éléments qui permettent d'identifier des personnes ou ressources ; ne pas conserver de clés, jetons, codes, noms de documents ou contenus métier dans un rapport partagé. Un résultat « sain » ou un test CI vert ne remplace jamais ces preuves.
